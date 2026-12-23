import React, { useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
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
  Modal,
  Upload,
  Skeleton,
  Popover,
  Badge,
  Grid,
} from "antd";
import { CiSearch } from "react-icons/ci";
import { IoIosClose } from "react-icons/io";
import { IoFilter } from "react-icons/io5";
import { LuSend } from "react-icons/lu";
import { FaLinkedinIn } from "react-icons/fa";
import { SlActionUndo } from "react-icons/sl";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import CommonTable from "../Common/CommonTable";
import { IoMdArrowDropleft, IoMdArrowDropright } from "react-icons/io";
import "./styles.css";
import "../Admissions/styles.css";
import {
  getAllDownlineUsers,
  getBranches,
  getCustomerById,
  getCustomers,
  getTableColumns,
  getUsers,
  updateTableColumns,
  verifyReview,
  viewCertForCustomer,
} from "../ApiService/action";
import {
  customersStatusDisplay,
  formatToBackendIST,
  getPreviousYearDec26ToCurrentYearDec25,
  isWithin30Days,
  modeOfTrainingOptions,
} from "../Common/Validation";
import { FcGoogle } from "react-icons/fc";
import CommonSpinner from "../Common/CommonSpinner";
import { DownloadOutlined } from "@ant-design/icons";
import { FaRegEye } from "react-icons/fa";
import { RedoOutlined } from "@ant-design/icons";
import moment from "moment";
import { AiOutlineEdit } from "react-icons/ai";
import CustomerUpdate from "./CustomerUpdate";
import { CommonMessage } from "../Common/CommonMessage";
import CommonSelectField from "../Common/CommonSelectField";
import { FiFilter } from "react-icons/fi";
import { MdOutlineSwapVert } from "react-icons/md";
import CommonDnd from "../Common/CommonDnd";
import { BsPatchCheckFill } from "react-icons/bs";
import { FaRegCopy } from "react-icons/fa6";
import { PiSealCheckFill } from "react-icons/pi";
import { GrCertificate } from "react-icons/gr";
import { CloseOutlined } from "@ant-design/icons";
import { LuFileClock } from "react-icons/lu";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonCertificateViewer from "../Common/CommonCertificateViewer";
import CustomerHistory from "./CustomerHistory";
import { useSelector } from "react-redux";
import FinanceVerify from "./FinanceVerify";
import StudentVerify from "./StudentVerify";
import AssignAndVerifyTrainer from "./AssignAndVerifyTrainer";
import ClassSchedule from "./ClassSchedule";
import PassesOutProcess from "./PassedOutProcess";
import DownloadRegistrationForm from "./DownloadRegistrationForm";
import DownloadTableAsCSV from "../Common/DownloadTableAsCSV";
import CustomerEmailTemplate from "./CustomerEmailTemplate";
import ParticularCustomerDetails from "./ParticularCustomerDetails";
import OthersHandling from "./OthersHandling";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import PreCertificate from "./PreCertificate";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import PrismaZoom from "react-prismazoom";
import RevertTrainerApproval from "./RevertTrainerApproval";
import ScrollableTabContainer from "../Common/ScrollableTabContainer";
import AssignTrainerToCustomer from "./AssignTrainerToCustomer";
import UpdateReviews from "./UpdateReviews";
import OverflowTooltip from "../Common/OverflowTooltip";
import CustomerOverview from "./CustomerOverview";
import CustomerOverviewSkeleton from "./CustomerOverviewSkeleton";
import CandidateNumberWithWhatsApp from "../Common/CandidateNumberWithWhatsApp";
import CustomerStatusRenderer, { CopyFormLink } from "./CustomerStatusRenderer";

export default function Customers() {
  const screens = Grid.useBreakpoint();
  const isLargeScreen = Boolean(screens.xl);
  const isVeryLargeScreen = Boolean(screens.xxl);
  const scrollRef = useRef();
  const customerUpdateRef = useRef();
  const financeVerifyRef = useRef();
  const studentVerifyRef = useRef();
  const assignAndVerifyTrainerRef = useRef();
  const classScheduleRef = useRef();
  const othersHandlingRef = useRef();
  const preCertificateRef = useRef();
  const emailTemplateRef = useRef();
  const mounted = useRef(false);
  const location = useLocation();
  const searchTimeoutRef = useRef(null);

  const scroll = (scrollOffset) => {
    if (!scrollRef.current) return;
    const start = scrollRef.current.scrollLeft;
    const end = start + scrollOffset;
    const duration = 300;
    const startTime = performance.now();

    const animateScroll = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = progress * (2 - progress); // easeOutQuad

      if (scrollRef.current) {
        scrollRef.current.scrollLeft = start + (end - start) * easeProgress;
      }

      if (progress < 1) {
        requestAnimationFrame(animateScroll);
      }
    };
    requestAnimationFrame(animateScroll);
  };
  //regions
  const regionOptions = useSelector((state) => state.globalregionslist);
  //permissions
  const permissions = useSelector((state) => state.userpermissions);
  const childUsers = useSelector((state) => state.childusers);
  const downlineUsers = useSelector((state) => state.downlineusers);

  const [bucketStatus, setBucketStatus] = useState("");
  const [customerBucketStatusCount, setCustomerBucketStatusCount] =
    useState(null);
  //filter usestates
  const [isOpenFilterDrawer, setIsOpenFilterDrawer] = useState(false);
  const [dateFilterType, setDateFilterType] = useState("Updated");
  const [selectedDates, setSelectedDates] = useState([]);
  const [searchValue, setSearchValue] = useState("");
  const [subUsers, setSubUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState([]);
  const prevSelectedUserIdRef = useRef("[]");
  const [allDownliners, setAllDownliners] = useState([]);
  const [defaultAllDownliners, setDefaultAllDownliners] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);
  const [modeOfTrainingFilterId, setModeOfTrainingFilterId] = useState(null);
  const [selectedOrigin, setSelectedOrigin] = useState("");
  const [classGoingSubBucketStatus, setClassGoingSubBucketStatus] =
    useState("");
  //bucket configuration
  const mainBuckets = [
    {
      value: "",
      label: "All",
      countKey: "total_count",
      activeClass: "addlead_tab_activebutton",
      inactiveClass: "addlead_tab_inactivebutton",
    },
    {
      value: "Student Onboarding",
      label: "Student Onboarding",
      countKey: "student_onboarding_count",
      activeClass: "customers_active_student_onboarding_container",
      inactiveClass: "customers_student_onboarding_container",
    },
    {
      value: "Training Coordination",
      label: "Training Coordination",
      countKey: "training_coordination_count",
      activeClass: "customers_active_trainer_coordination_container",
      inactiveClass: "customers_trainer_coordination_container",
    },
    {
      value: "Progress Monitoring",
      label: "Progress Monitoring",
      countKey: "progress_monitoring_count",
      activeClass: "customers_active_progress_monitoring_container",
      inactiveClass: "customers_progress_monitoring_container",
    },
    {
      value: "Course completion",
      label: "Course Completion",
      countKey: "course_completion_count",
      activeClass: "customers_active_course_completion_container",
      inactiveClass: "customers_course_completion_container",
    },
    {
      value: "Reviews & Certification",
      label: "Reviews & Certification",
      countKey: "reviews_certification_count",
      activeClass: "customers_active_review_and_cert_container",
      inactiveClass: "customers_review_and_cert_container",
    },
  ];
  const bucketConfigs = {
    "Student Onboarding": [
      {
        label: "Form Pending",
        value: "Form Pending",
        countKey: "form_pending",
        activeClass: "customers_active_formpending_container",
        inactiveClass: "customers_formpending_container",
      },

      // Special Payment Verify / Payment Rejected button
      {
        type: "payment",
      },

      {
        label: "Student Verify",
        value: "Awaiting Verify",
        countKey: "awaiting_verify",
        activeClass: "customers_active_studentvefity_container",
        inactiveClass: "customers_studentvefity_container",
      },

      {
        label: "Assign Trainer",
        value: "assign_trainer",
        countKey: "assign_trainer",
        activeClass: "customers_active_assigntrainers_container",
        inactiveClass: "customers_assigntrainers_container",

        onClick: () => {
          setTrainerSubbucketsStatus("");
        },
      },
    ],

    "Training Coordination": [
      {
        label: "Awaiting Class",
        value: "Awaiting Class",
        countKey: "awaiting_class",
        activeClass: "customers_active_awaitingclass_container",
        inactiveClass: "customers_awaitingclass_container",
      },
    ],

    "Progress Monitoring": [
      {
        label: "Class Scheduled",
        value: "Class Scheduled",
        countKey: "class_scheduled",
        activeClass: "customers_active_classschedule_container",
        inactiveClass: "customers_classschedule_container",
      },

      {
        label: "Class Going",
        value: "Class Going",
        countKey: "class_going",
        activeClass: "customers_active_classgoing_container",
        inactiveClass: "customers_classgoing_container",

        onClick: () => {
          setClassGoingSubBucketStatus("");

          return {
            classGoingSubBucketStatus: null,
          };
        },
      },

      {
        label: "Escalated",
        value: "Escalated",
        countKey: "escalated",
        activeClass: "customers_active_escalated_container",
        inactiveClass: "customers_escalated_container",
      },

      {
        label: "Hold",
        value: "Hold",
        countKey: "hold",
        activeClass: "customers_active_studentvefity_container",
        inactiveClass: "customers_studentvefity_container",
      },
    ],

    "Course completion": [
      {
        label: "Passedout Process",
        value: "Passedout process",
        countKey: "passedout_process",
        activeClass: "customers_active_feedback_container",
        inactiveClass: "customers_feedback_container",
      },
    ],

    "Reviews & Certification": [
      {
        label: "Course Completed",
        value: "Completed",
        countKey: "completed",
        activeClass: "customers_active_completed_container",
        inactiveClass: "customers_completed_container",
      },

      {
        label: "Only Demo",
        value: "Demo Completed",
        countKey: "demo_completed",
        activeClass: "customers_active_classgoing_container",
        inactiveClass: "customers_classgoing_container",
      },

      {
        label: "Self-Paced",
        value: "Videos Given",
        countKey: "videos_given",
        activeClass: "trainers_active_stage4_container",
        inactiveClass: "trainers_stage4_container",
      },

      {
        label: "Refund",
        value: "Refund",
        countKey: "refund",
        activeClass: "customers_active_escalated_container",
        inactiveClass: "customers_escalated_container",
      },

      {
        label: "Others",
        value: "Others",
        countKey: "Others",
        activeClass: "customers_active_others_container",
        inactiveClass: "customers_others_container",
      },
    ],
  };
  const currentBucketConfigs = bucketConfigs[bucketStatus] || [];

  const trainerSubbucketConfigs = [
    {
      label: "Awaiting Trainer",
      value: "Awaiting Trainer",
      countKey: "awaiting_trainer",
      activeClass: "customers_active_awaitingclass_container",
      inactiveClass: "customers_awaitingclass_container",
    },
    {
      label: "Trainer Rejected",
      value: "Trainer Rejected",
      countKey: "trainer_rejected",
      activeClass: "customers_active_paymentreject_container",
      inactiveClass: "customers_paymentreject_container",
    },
    {
      label: "Verify Trainer",
      value: "Awaiting Trainer Verify",
      countKey: "awaiting_trainer_verify",
      activeClass: "customers_active_verifytrainers_container",
      inactiveClass: "customers_verifytrainers_container",
      role: "RM",
    },
    {
      label: "Trainer Approval",
      value: "Trainer Approval",
      countKey: "trainer_approval",
      activeClass: "customers_active_trainerapproval_container",
      inactiveClass: "customers_trainerapproval_container",
      role: "CFO",
    },
    {
      label: "Approval Rejected",
      value: "Approval Rejected",
      countKey: "approval_rejected",
      activeClass: "customers_active_paymentreject_container",
      inactiveClass: "customers_paymentreject_container",
      role: "CFO",
    },
  ];
  const classGoingSubbucketConfigs = [
    {
      label: "25 & Below",
      value: "under_25",
      countKey: "under_25",
      activeClass: "trainers_active_stage1_container",
      inactiveClass: "trainers_stage1_container",
    },
    {
      label: "50 & Below",
      value: "under_50",
      countKey: "under_50",
      activeClass: "trainers_active_stage2_container",
      inactiveClass: "trainers_stage2_container",
    },
    {
      label: "75 & Below",
      value: "under_75",
      countKey: "under_75",
      activeClass: "trainers_active_stage4_container",
      inactiveClass: "trainers_stage4_container",
    },
    {
      label: "99 & Below",
      value: "under_99",
      countKey: "under_99",
      activeClass: "customers_active_trainer_coordination_container",
      inactiveClass: "customers_trainer_coordination_container",
    },
  ];
  //-------------------------------------------------------------------
  const [isOpenDetailsDrawer, setIsOpenDetailsDrawer] = useState(false);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [regionCounts, setRegionCounts] = useState(null);
  const [regionAndBranchWiseCounts, setRegionAndBranchWiseCounts] = useState(
    [],
  );
  const [customerStatusCount, setCustomerStatusCount] = useState(null);
  const [classGoingCounts, setClassGoingCounts] = useState(null);
  const [isOpenEditDrawer, setIsOpenEditDrawer] = useState(false);
  const [updateDrawerTabKey, setUpdateDrawerTabKey] = useState("1");
  const [showLeftScroll, setShowLeftScroll] = useState(false);
  const [showRightScroll, setShowRightScroll] = useState(false);

  const checkScrollButtons = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
      setShowLeftScroll(scrollLeft > 0);
      setShowRightScroll(scrollLeft + clientWidth < scrollWidth - 1);
    }
  };

  useEffect(() => {
    checkScrollButtons();
    window.addEventListener("resize", checkScrollButtons);
    return () => window.removeEventListener("resize", checkScrollButtons);
  }, [bucketStatus, customerStatusCount]);
  const [customerId, setCustomerId] = useState(null);
  const [updateButtonLoading, setUpdateButtonLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [isStatusUpdateDrawer, setIsStatusUpdateDrawer] = useState(false);
  const [isStatusUpdateDrawerLoading, setIsStatusUpdateDrawerLoading] =
    useState(false);
  const [drawerContentStatus, setDrawerContentStatus] = useState("");
  //profile image usestates
  const [profilePictureArray, setProfilePictureArray] = useState([]);

  //form usesates
  //awaiting finance
  const [isSwap, setIsSwap] = useState(false);
  //student verify usestates
  //assign trainer usestates
  const [trainerSubbucketStatus, setTrainerSubbucketsStatus] = useState("");
  //trainer verify usestates
  const [rejectbuttonLoader, setRejectButtonLoader] = useState(false);
  //class schedule usestates
  //class going usestates
  //feedback usestates
  const [verifyButtonLoading, setVerifyButtonLoading] = useState(false);
  const [certHtmlContent, setCertHtmlContent] = useState("");
  const [isOpenViewCertModal, setIsOpenViewCertModal] = useState(false);
  const [certificateName, setCertificateName] = useState("");

  //customer history usestates
  const [isOpenCustomerHistoryDrawer, setIsOpenCustomerHistoryDrawer] =
    useState(false);
  const [selectedHistoryCustomerId, setSelectedHistoryCustomerId] =
    useState(null);

  const [loading, setLoading] = useState(true);
  //email template usestates
  const [isOpenEmailTemplateDrawer, setIsOpenEmailTemplateDrawer] =
    useState(false);
  //branch filter
  const [branchOptions, setBranchOptions] = useState([
    { id: 1, name: "Classroom", checked: true },
    { id: 1, name: "Online", checked: true },
  ]);
  const [duplicateBranchOptions, setDuplicateBranchOptions] = useState([
    { id: 1, name: "Classroom", checked: true },
    { id: 1, name: "Online", checked: true },
  ]);
  //review modal
  const [isOpenReviewScreenshotModal, setIsOpenReviewScreenshotModal] =
    useState(false);
  const [reviewScreenshot, setReviewScreenshot] = useState("");
  const [reviewModalTitle, setReviewModalTitle] = useState("");
  //revert modal
  const [isOpenRevertModal, setIsOpenRevertModal] = useState("");
  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  //download usestates
  const [downloadLoading, setDownloadLoading] = useState(false);

  //table dnd
  const [loginUserId, setLoginUserId] = useState("");
  const [updateTableId, setUpdateTableId] = useState(null);
  const [checkAll, setCheckAll] = useState(false);

  const nonChangeColumns = [
    {
      title: "Joined On",
      key: "date_of_joining",
      dataIndex: "date_of_joining",
      width: 100,
      render: (text) => {
        return <p>{text ? moment(text).format("DD/MM/YYYY") : "-"}</p>;
      },
    },
    {
      title: "Candidate Name / ID",
      key: "name",
      dataIndex: "name",
      width: 160,
      render: (text, record) => {
        return (
          <div className="customers_candidatename_container">
            <EllipsisTooltip text={text} />
            {record.student_id && (
              <span className="customers_studentid_badge">
                {record.student_id}
              </span>
            )}
          </div>
        );
      },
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
            phoneCode={record.phonecode}
            whatsapp={record.whatsapp}
            whatsappPhoneCode={record.whatsapp_phone_code}
          />
        );
      },
    },
    {
      title: "Course ",
      key: "course_name",
      dataIndex: "course_name",
      width: 150,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Balance",
      key: "balance_amount",
      dataIndex: "balance_amount",
      width: 95,
      render: (text) => {
        const amount = Number(text);

        return (
          <p
            style={{
              color: amount === 0 ? "green" : "#D32F2F",
              margin: 0,
              fontWeight: 700,
            }}
          >
            {text !== null && text !== undefined
              ? amount.toLocaleString("en-IN")
              : "-"}
          </p>
        );
      },
    },
    {
      title: "RA",
      key: "ra_name",
      dataIndex: "ra_name",
      width: 80,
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
      key: "hr_name",
      dataIndex: "hr_name",
      width: 80,
      align: "center",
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
      title: "Trainer Name",
      key: "trainer_name",
      dataIndex: "trainer_data",
      width: 120,
      render: (trainerData) => {
        const trainerNames = trainerData
          ?.map((trainer) => trainer.trainer_name)
          .filter(Boolean)
          .join(", ");

        return <EllipsisTooltip text={trainerNames || "-"} />;
      },
    },
    {
      title: "Trainer Comm. %",
      key: "commercial_percentage",
      dataIndex: "trainer_data",
      width: 130,
      render: (trainerData) => {
        const percentages = trainerData
          ?.map((trainer) => trainer.commercial_percentage)
          .filter(
            (value) => value !== null && value !== undefined && value !== "",
          )
          .map((value) => Number(value));

        return (
          <p
            className="customerdetails_text"
            style={{
              fontWeight: 700,
              fontSize: "12px",
            }}
          >
            {percentages?.length
              ? percentages.map((value, index) => (
                  <span
                    key={index}
                    style={{
                      color:
                        value < 18
                          ? "#3c9111" // green
                          : value >= 18 && value <= 22
                            ? "#ffa502" // yellow
                            : value > 24
                              ? "#d32f2f" // red
                              : "",
                    }}
                  >
                    {value}%{index < percentages.length - 1 ? ", " : ""}
                  </span>
                ))
              : "-"}
          </p>
        );
      },
    },
    {
      title: "Comments",
      key: "trainer_mapping_comments",
      dataIndex: "trainer_data",
      width: 140,
      render: (trainerData) => {
        const comments = trainerData
          ?.map((trainer) => trainer.trainer_mapping_comments)
          .filter(Boolean)
          .join(", ");
        return <EllipsisTooltip text={comments || "-"} />;
      },
    },
    //rejected trainer details start
    {
      title: "Trainer Name",
      key: "last_rejected_trainer_name",
      dataIndex: "last_rejected_trainer_name",
      width: 120,
      render: (text) => {
        return <EllipsisTooltip text={text || "-"} />;
      },
    },
    {
      title: "Trainer Comm. %",
      key: "last_rejected_trainer_commercial_percentage",
      dataIndex: "last_rejected_trainer_commercial_percentage",
      width: 130,
      render: (text) => {
        if (text === null || text === undefined || text === "") {
          return "-";
        }

        const percentages = Number(text);

        return (
          <p
            className="customerdetails_text"
            style={{
              fontWeight: 700,
              fontSize: "12px",
            }}
          >
            <span
              style={{
                color:
                  percentages < 18
                    ? "#3c9111"
                    : percentages >= 18 && percentages <= 22
                      ? "#ffa502"
                      : percentages > 24
                        ? "#d32f2f"
                        : "",
              }}
            >
              {percentages}%
            </span>
          </p>
        );
      },
    },
    {
      title: "Rejected Reason",
      key: "last_trainer_rejected_reason",
      dataIndex: "last_trainer_rejected_reason",
      width: 140,
      render: (text) => {
        return <EllipsisTooltip text={text || "-"} />;
      },
    },
    //rejected trainer details end
    {
      title: "Rejected Reason",
      key: "approval_rejected_reason",
      dataIndex: "trainer_data",
      width: 140,
      render: (trainerData) => {
        const comments = trainerData
          ?.map((trainer) => trainer.approval_rejected_reason)
          .filter(Boolean)
          .join(", ");
        return <EllipsisTooltip text={comments || "-"} />;
      },
    },
    {
      title: "Class Scheduled At",
      key: "class_scheduled_at",
      dataIndex: "class_scheduled_at",
      width: 140,
      render: (text) => {
        return <p>{text ? moment(text).format("DD/MM/YYYY") : "-"}</p>;
      },
    },
    {
      title: "Review Status",
      key: "review_status",
      dataIndex: "review_status",
      width: 120,
      render: (text, record) => {
        return (
          <div className="customers_review_container">
            {record?.google_review ? (
              <div
                className="customers_review_google_active"
                onClick={() => {
                  setReviewModalTitle("Google Review");
                  setCustomerDetails(record);
                  setReviewScreenshot(record?.google_review);
                  setIsOpenReviewScreenshotModal(true);
                }}
              >
                <FcGoogle size={15} />
                {record?.is_google_verified === 1 && (
                  <PiSealCheckFill size={13} className="google_verified_icon" />
                )}
              </div>
            ) : (
              <Tooltip title="Google Review Not Collected">
                <div className="customers_review_inactive">
                  <FcGoogle size={15} className="customers_review_grayscale" />
                </div>
              </Tooltip>
            )}
            {record?.linkedin_review ? (
              <div
                className="customers_review_linkedin_active"
                onClick={() => {
                  setReviewModalTitle("LinkedIn Review");
                  setCustomerDetails(record);
                  setReviewScreenshot(record?.linkedin_review);
                  setIsOpenReviewScreenshotModal(true);
                }}
              >
                <FaLinkedinIn size={14} color="#0a66c2" />
                {record?.is_linkedin_verified === 1 && (
                  <PiSealCheckFill size={13} className="google_verified_icon" />
                )}
              </div>
            ) : (
              <Tooltip title="LinkedIn Review Not Collected">
                <div className="customers_review_inactive">
                  <FaLinkedinIn size={14} color="#8c8c8c" />
                </div>
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: "Sale Executive",
      key: "lead_assigned_to_name",
      dataIndex: "lead_assigned_to_name",
      width: 110,
      render: (text, record) => {
        const salse_executive = `${record.lead_assigned_to_view_user_id} - ${text}`;
        return (
          <div style={{ textAlign: "center", width: "100%" }}>
            <OverflowTooltip
              title={salse_executive}
              children={record.lead_assigned_to_view_user_id}
            />
          </div>
        );
      },
    },
    {
      title: "Last Updated At",
      key: "last_updated_at",
      dataIndex: "last_updated_at",
      width: 120,
      fixed: "right",
      render: (text) => {
        return <p>{text ? moment(text).format("DD/MM/YYYY") : "-"}</p>;
      },
    },
    {
      title: "Status",
      key: "status",
      dataIndex: "status",
      fixed: "right",
      width: 170,
      ...(status === "" || status === "Others"
        ? {
            sorter: (a, b) =>
              customersStatusDisplay(a).localeCompare(
                customersStatusDisplay(b),
              ),
            sortDirections: ["ascend", "descend"],
          }
        : {}),
      render: (text, record) => {
        let classPercent = 0;

        if (
          record.class_percentage !== null &&
          record.class_percentage !== undefined
        ) {
          const parsed = parseFloat(record.class_percentage);
          classPercent = isNaN(parsed) ? 0 : parsed;
        }
        return (
          <div
            style={{
              display: "flex",
              gap: "6px",
              alignItems: "center",
            }}
          >
            <Tooltip
              placement="bottomLeft"
              className="customers_statustooltip"
              color="#fff"
              styles={{
                body: {
                  width: text === "Videos Given" ? "150px" : "300px",
                  maxWidth: "none",
                  whiteSpace: "normal",
                },
              }}
              // open={true}
              title={
                <>
                  {text === "Videos Given" ? (
                    <Row>
                      <Col span={24}>
                        <div
                          className="customers_classcompleted_container"
                          style={{ marginBottom: "6px" }}
                        >
                          <BsPatchCheckFill color="#3c9111" />
                          <p className="customers_classgoing_completedtext">
                            Videos Purchased
                          </p>
                        </div>
                      </Col>
                    </Row>
                  ) : (
                    <Row>
                      {/* <Col span={12}>
                      {record.is_last_pay_rejected === 1 ? (
                        <>
                          <button
                            className="customers_finance_updatepayment_button"
                            onClick={() => {
                              if (!permissions.includes("Update Payment")) {
                                CommonMessage("error", "Access Denied");
                                return;
                              }
                              setDrawerContentStatus("Update Payment");
                              getParticularCustomerDetails(record?.id);
                              setCollapseDefaultKey(["1"]);
                              setIsStatusUpdateDrawer(true);
                            }}
                          >
                            Update Payment
                          </button>
                        </>
                      ) : record.status === "Form Pending" ||
                        record.status === "Awaiting Finance" ||
                        record.is_second_due === 1 ? (
                        <Checkbox
                          className="customers_statuscheckbox"
                          style={{ marginTop: "6px" }}
                          checked={false}
                          onChange={(e) => {
                            if (record.status === "Form Pending") {
                              CommonMessage(
                                "warning",
                                "Form not submitted yet",
                              );
                            } else {
                              if (!permissions.includes("Finance Verify")) {
                                CommonMessage("error", "Access Denied");
                                return;
                              }
                              getParticularCustomerDetails(record?.id);
                              setDrawerContentStatus("Finance Verify");
                              setCollapseDefaultKey(["1"]);
                              setIsStatusUpdateDrawer(true);
                            }
                          }}
                        >
                          Finance Verify
                        </Checkbox>
                      ) : (
                        <div
                          className="customers_classcompleted_container"
                          style={{ marginBottom: "6px" }}
                        >
                          <BsPatchCheckFill color="#3c9111" />
                          <p className="customers_classgoing_completedtext">
                            Finance Verified
                          </p>
                        </div>
                      )}
                    </Col> */}

                      <Col span={12}>
                        {record.status === "Form Pending" ||
                        record.status === "Awaiting Finance" ||
                        record.status === "Payment Rejected" ||
                        record.status === "Awaiting Verify" ? (
                          <Checkbox
                            className="customers_statuscheckbox"
                            checked={false}
                            onChange={(e) => {
                              if (record.status === "Form Pending") {
                                CommonMessage(
                                  "warning",
                                  "Form not submitted yet",
                                );
                              } else if (
                                record.status === "Awaiting Finance" ||
                                record.status === "Payment Rejected"
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Payment not verified yet",
                                );
                              } else if (record.status != "Awaiting Verify") {
                                CommonMessage("warning", "Already Verified");
                              } else if (record.status === "Awaiting Verify") {
                                if (!permissions.includes("Student Verify")) {
                                  CommonMessage("error", "Access Denied");
                                  return;
                                }
                                if (record.user_edit_access === "no") {
                                  CommonMessage(
                                    "error",
                                    "Candidate is assigned to another branch",
                                  );
                                  return;
                                }
                                getParticularCustomerDetails(record?.id);
                                setDrawerContentStatus("Student Verify");
                                setIsStatusUpdateDrawer(true);
                              }
                            }}
                          >
                            Student Verify
                          </Checkbox>
                        ) : (
                          <>
                            {permissions.includes("Student Verify") &&
                            record.trainer_fixation_call == 0 ? (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  marginTop: "3px",
                                  marginBottom: "6px",
                                }}
                              >
                                <button
                                  className="customers_update_studentverify_button"
                                  onClick={() => {
                                    if (
                                      !permissions.includes("Student Verify")
                                    ) {
                                      CommonMessage("error", "Access Denied");
                                      return;
                                    }
                                    if (record.user_edit_access === "no") {
                                      CommonMessage(
                                        "error",
                                        "Candidate is assigned to another branch",
                                      );
                                      return;
                                    }
                                    getParticularCustomerDetails(record?.id);
                                    setDrawerContentStatus("Student Verify");
                                    setIsStatusUpdateDrawer(true);
                                  }}
                                >
                                  Update Std Verify
                                </button>
                              </div>
                            ) : (
                              <div
                                className="customers_classcompleted_container"
                                style={{ marginBottom: "6px" }}
                              >
                                <BsPatchCheckFill color="#3c9111" />
                                <p className="customers_classgoing_completedtext">
                                  Student Verified
                                </p>
                              </div>
                            )}
                          </>
                        )}
                      </Col>

                      <Col span={12}>
                        {record.status === "Form Pending" ||
                        record.status === "Awaiting Finance" ||
                        record.status === "Awaiting Verify" ||
                        record.status === "Awaiting Trainer" ||
                        record.status === "Payment Rejected" ||
                        record.status === "Trainer Rejected" ||
                        (record.status === "Escalated" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Hold" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Partially Closed" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Discontinued" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Videos Given" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Demo Completed" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Refund" &&
                          record.trainer_hr_id == null) ? (
                          <Checkbox
                            className="customers_statuscheckbox"
                            checked={false}
                            onChange={(e) => {
                              if (record.status === "Form Pending") {
                                CommonMessage(
                                  "warning",
                                  "Form not submitted yet",
                                );
                              } else if (
                                record.status === "Awaiting Finance" ||
                                record.status === "Payment Rejected"
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Payment not verified yet",
                                );
                              } else if (record.status === "Awaiting Verify") {
                                CommonMessage(
                                  "warning",
                                  "Customer not Verified Yet",
                                );
                              } else if (
                                record.status === "Awaiting Trainer" ||
                                record.status === "Trainer Rejected" ||
                                (record.status === "Escalated" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Hold" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Partially Closed" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Discontinued" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Videos Given" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Demo Completed" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Refund" &&
                                  record.trainer_hr_id == null)
                              ) {
                                if (!permissions.includes("Trainer Assign")) {
                                  CommonMessage("error", "Access Denied");
                                  return;
                                }
                                if (record.user_edit_access === "no") {
                                  CommonMessage(
                                    "error",
                                    "Candidate is assigned to another branch",
                                  );
                                  return;
                                }
                                getParticularCustomerDetails(record?.id);
                                setDrawerContentStatus("Assign Trainer");
                                setIsStatusUpdateDrawer(true);
                              } else {
                                CommonMessage(
                                  "warning",
                                  "Trainer Already Assigned",
                                );
                              }
                            }}
                          >
                            Assign Trainer
                          </Checkbox>
                        ) : (
                          <>
                            {permissions.includes("Update Assigned Trainer") ? (
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  marginTop: "3px",
                                }}
                              >
                                {/* {isSpecialUser || isJoiningDateEligible ? ( */}
                                <button
                                  className="customers_update_trainer_button"
                                  onClick={() => {
                                    if (
                                      !permissions.includes(
                                        "Update Assigned Trainer",
                                      )
                                    ) {
                                      CommonMessage("error", "Access Denied");
                                      return;
                                    }

                                    getParticularCustomerDetails(record?.id);
                                    setDrawerContentStatus(
                                      "Update Assigned Trainer",
                                    );
                                    setIsStatusUpdateDrawer(true);
                                  }}
                                >
                                  Update Trainer
                                </button>
                                {/* ) : (
                                <div
                                  className="customers_classcompleted_container"
                                  style={{ marginBottom: "6px" }}
                                >
                                  <BsPatchCheckFill color="#3c9111" />
                                  <p className="customers_classgoing_completedtext">
                                    Trainer Assigned
                                  </p>
                                </div>
                              )} */}
                              </div>
                            ) : (
                              <div
                                className="customers_classcompleted_container"
                                style={{ marginBottom: "6px" }}
                              >
                                <BsPatchCheckFill color="#3c9111" />
                                <p className="customers_classgoing_completedtext">
                                  Trainer Assigned
                                </p>
                              </div>
                            )}
                          </>
                        )}
                      </Col>

                      <Col span={12}>
                        {record.status === "Form Pending" ||
                        record.status === "Awaiting Finance" ||
                        record.status === "Awaiting Verify" ||
                        record.status === "Awaiting Trainer" ||
                        record.status === "Awaiting Trainer Verify" ||
                        record.status === "Approval Rejected" ||
                        record.status === "Payment Rejected" ||
                        record.status === "Trainer Rejected" ||
                        (record.status === "Escalated" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Hold" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Partially Closed" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Discontinued" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Videos Given" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Demo Completed" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Refund" &&
                          record.trainer_hr_id == null) ? (
                          <Checkbox
                            className="customers_statuscheckbox"
                            checked={false}
                            onChange={(e) => {
                              if (record.status === "Form Pending") {
                                CommonMessage(
                                  "warning",
                                  "Form not submitted yet",
                                );
                              } else if (
                                record.status === "Awaiting Finance" ||
                                record.status === "Payment Rejected"
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Payment not verified yet",
                                );
                              } else if (record.status === "Awaiting Verify") {
                                CommonMessage(
                                  "warning",
                                  "Customer not Verified Yet",
                                );
                              } else if (
                                record.status === "Awaiting Trainer" ||
                                record.status === "Trainer Rejected" ||
                                (record.status === "Escalated" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Hold" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Partially Closed" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Discontinued" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Videos Given" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Demo Completed" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Refund" &&
                                  record.trainer_hr_id == null)
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Trainer not assigned yet",
                                );
                              } else if (
                                record.status === "Awaiting Trainer Verify" ||
                                record.status === "Approval Rejected"
                              ) {
                                if (!permissions.includes("Trainer Verify")) {
                                  CommonMessage("error", "Access Denied");
                                  return;
                                }
                                getParticularCustomerDetails(record?.id);
                                setDrawerContentStatus("Trainer Verify");
                                setIsStatusUpdateDrawer(true);
                              } else {
                                CommonMessage(
                                  "warning",
                                  "Trainer Already Verified",
                                );
                              }
                            }}
                          >
                            Verify Trainer
                          </Checkbox>
                        ) : (
                          <div
                            className="customers_classcompleted_container"
                            style={{ marginBottom: "6px" }}
                          >
                            <BsPatchCheckFill color="#3c9111" />
                            <p className="customers_classgoing_completedtext">
                              Trainer Verified
                            </p>
                          </div>
                        )}
                      </Col>

                      <Col span={12}>
                        {record.status === "Form Pending" ||
                        record.status === "Awaiting Finance" ||
                        record.status === "Awaiting Verify" ||
                        record.status === "Awaiting Trainer" ||
                        record.status === "Awaiting Trainer Verify" ||
                        record.status === "Payment Rejected" ||
                        record.status === "Trainer Rejected" ||
                        record.status === "Trainer Approval" ||
                        record.status === "Approval Rejected" ||
                        (record.status === "Escalated" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Hold" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Partially Closed" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Discontinued" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Videos Given" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Demo Completed" &&
                          record.trainer_hr_id == null) ||
                        (record.status === "Refund" &&
                          record.trainer_hr_id == null) ? (
                          <Checkbox
                            className="customers_statuscheckbox"
                            checked={false}
                            onChange={(e) => {
                              if (record.status === "Form Pending") {
                                CommonMessage(
                                  "warning",
                                  "Form not submitted yet",
                                );
                              } else if (
                                record.status === "Awaiting Finance" ||
                                record.status === "Payment Rejected"
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Payment not verified yet",
                                );
                              } else if (record.status === "Awaiting Verify") {
                                CommonMessage(
                                  "warning",
                                  "Customer not Verified Yet",
                                );
                              } else if (
                                record.status === "Awaiting Trainer" ||
                                record.status === "Trainer Rejected" ||
                                (record.status === "Escalated" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Hold" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Partially Closed" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Discontinued" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Videos Given" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Demo Completed" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Refund" &&
                                  record.trainer_hr_id == null)
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Trainer not assigned yet",
                                );
                              } else if (
                                record.status === "Awaiting Trainer Verify" ||
                                record.status === "Approval Rejected"
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Trainer not verified yet",
                                );
                                return;
                              } else if (record.status === "Trainer Approval") {
                                if (!permissions.includes("Approve Trainer")) {
                                  CommonMessage("error", "Access Denied");
                                  return;
                                }
                                getParticularCustomerDetails(record?.id);
                                setDrawerContentStatus("Trainer Approval");
                                setIsStatusUpdateDrawer(true);
                              } else {
                                CommonMessage(
                                  "warning",
                                  "Trainer Already Verified",
                                );
                              }
                            }}
                          >
                            Approve Trainer
                          </Checkbox>
                        ) : (
                          <div
                            className="customers_classcompleted_container"
                            style={{ marginBottom: "6px" }}
                          >
                            <BsPatchCheckFill color="#3c9111" />
                            <p className="customers_classgoing_completedtext">
                              Trainer Approved
                            </p>
                          </div>
                        )}
                      </Col>

                      <Col span={12}>
                        {record.status === "Form Pending" ||
                        record.status === "Awaiting Finance" ||
                        record.status === "Awaiting Verify" ||
                        record.status === "Awaiting Trainer" ||
                        record.status === "Awaiting Trainer Verify" ||
                        record.status === "Trainer Approval" ||
                        record.status === "Approval Rejected" ||
                        record.status === "Payment Rejected" ||
                        record.status === "Trainer Rejected" ||
                        record.status === "Awaiting Class" ||
                        record.status === "Hold" ||
                        record.status === "Escalated" ||
                        record.status === "Partially Closed" ||
                        record.status === "Discontinued" ||
                        record.status === "Demo Completed" ||
                        record.status === "Videos Given" ||
                        record.status === "Refund" ? (
                          <Checkbox
                            className="customers_statuscheckbox"
                            checked={false}
                            onChange={(e) => {
                              if (record.status === "Form Pending") {
                                CommonMessage(
                                  "warning",
                                  "Form not submitted yet",
                                );
                              } else if (
                                record.status === "Awaiting Finance" ||
                                record.status === "Payment Rejected"
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Payment not verified yet",
                                );
                              } else if (record.status === "Awaiting Verify") {
                                CommonMessage(
                                  "warning",
                                  "Customer not Verified Yet",
                                );
                              } else if (
                                record.status === "Awaiting Trainer" ||
                                record.status === "Trainer Rejected" ||
                                (record.status === "Escalated" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Hold" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Partially Closed" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Discontinued" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Videos Given" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Demo Completed" &&
                                  record.trainer_hr_id == null) ||
                                (record.status === "Refund" &&
                                  record.trainer_hr_id == null)
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Trainer not assigned yet",
                                );
                              } else if (
                                record.status === "Awaiting Trainer Verify"
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Trainer not Verified yet",
                                );
                              } else if (
                                record.status === "Awaiting Trainer Verify" ||
                                record.status === "Approval Rejected"
                              ) {
                                CommonMessage(
                                  "warning",
                                  "Trainer not verified yet",
                                );
                                return;
                              } else if (
                                record.status === "Awaiting Class" ||
                                record.status === "Hold" ||
                                record.status === "Escalated" ||
                                record.status === "Partially Closed" ||
                                record.status === "Discontinued" ||
                                record.status === "Demo Completed" ||
                                record.status === "Refund"
                              ) {
                                if (!permissions.includes("Class Schedule")) {
                                  CommonMessage("error", "Access Denied");
                                  return;
                                }
                                if (record.user_edit_access === "no") {
                                  CommonMessage(
                                    "error",
                                    "Candidate is assigned to another branch",
                                  );
                                  return;
                                }
                                getParticularCustomerDetails(record?.id);
                                setDrawerContentStatus("Class Schedule");
                                setIsStatusUpdateDrawer(true);
                              } else {
                                CommonMessage(
                                  "warning",
                                  "Class Already Scheduled",
                                );
                              }
                            }}
                          >
                            Schedule Class
                          </Checkbox>
                        ) : record.status === "Class Scheduled" ? (
                          <button
                            className="customers_updateschedulebutton"
                            onClick={() => {
                              if (!permissions.includes("Class Schedule")) {
                                CommonMessage("error", "Access Denied");
                                return;
                              }
                              if (record.user_edit_access === "no") {
                                CommonMessage(
                                  "error",
                                  "Candidate is assigned to another branch",
                                );
                                return;
                              }
                              getParticularCustomerDetails(record?.id);
                              setDrawerContentStatus("Class Schedule");
                              setIsStatusUpdateDrawer(true);
                            }}
                          >
                            Update Schedule
                          </button>
                        ) : (
                          <div
                            className="customers_classcompleted_container"
                            style={{ marginBottom: "6px" }}
                          >
                            <BsPatchCheckFill color="#3c9111" />
                            <p className="customers_classgoing_completedtext">
                              Class Scheduled
                            </p>
                          </div>
                        )}
                      </Col>

                      {/* {record.status === "Class Going" ||
                    record.status === "Passedout process" ||
                    record.status === "Completed" ? (
                      <Col span={12}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            marginTop: "3px",
                            marginBottom: "8px",
                          }}
                        >
                          <button
                            className="customers_update_trainer_coordination_button"
                            onClick={() => {
                              if (
                                !permissions.includes(
                                  "Update Trainer Coordination",
                                )
                              ) {
                                CommonMessage("error", "Access Denied");
                                return;
                              }
                              if (record.user_edit_access === "no") {
                                CommonMessage(
                                  "error",
                                  "Candidate is assigned to another branch",
                                );
                                return;
                              }
                              getParticularCustomerDetails(record?.id);
                              setDrawerContentStatus("Class Schedule");
                              setIsStatusUpdateDrawer(true);
                            }}
                          >
                            Update Trnr Coord
                          </button>
                        </div>
                      </Col>
                    ) : (
                      ""
                    )} */}

                      {record.status === "Class Going" ||
                      record.status === "Passedout process" ||
                      record.status === "Completed" ? (
                        <Col span={12}>
                          {classPercent < 100 ? (
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                              }}
                            >
                              <button
                                className="customers_classgoing_updatebutton"
                                onClick={() => {
                                  if (
                                    !permissions.includes("Update Class Going")
                                  ) {
                                    CommonMessage("error", "Access Denied");
                                    return;
                                  }
                                  if (record.user_edit_access === "no") {
                                    CommonMessage(
                                      "error",
                                      "Candidate is assigned to another branch",
                                    );
                                    return;
                                  }
                                  getParticularCustomerDetails(record?.id);
                                  setDrawerContentStatus("Class Going");
                                  setIsStatusUpdateDrawer(true);
                                }}
                              >
                                Update Class Going
                              </button>
                            </div>
                          ) : (
                            <div className="customers_classcompleted_container">
                              <BsPatchCheckFill color="#3c9111" />
                              <p className="customers_classgoing_completedtext">
                                100% Class Completed
                              </p>
                            </div>
                          )}
                        </Col>
                      ) : (
                        ""
                      )}

                      {classPercent > 25 &&
                        (record.status === "Class Going" ||
                          record.status === "Passedout process" ||
                          record.status === "Completed") && (
                          <Col span={12}>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                marginTop: "6px",
                                marginBottom: "6px",
                              }}
                            >
                              <button
                                className="customers_reviews_updatebutton"
                                onClick={() => {
                                  if (
                                    !permissions.includes(
                                      "Update Passedout Process",
                                    )
                                  ) {
                                    CommonMessage("error", "Access Denied");
                                    return;
                                  }
                                  if (record.user_edit_access === "no") {
                                    CommonMessage(
                                      "error",
                                      "Candidate is assigned to another branch",
                                    );
                                    return;
                                  }
                                  getParticularCustomerDetails(record?.id);
                                  setDrawerContentStatus("Update Reviews");
                                  setIsStatusUpdateDrawer(true);
                                }}
                              >
                                Update Reviews
                              </button>
                            </div>
                          </Col>
                        )}

                      {record.status === "Passedout process" ||
                      record.status === "Completed" ? (
                        <>
                          <Col
                            span={12}
                            style={{ marginTop: "6px", marginBottom: "6px" }}
                          >
                            <button
                              className="customers_addfeedbackbutton"
                              onClick={() => {
                                if (
                                  !permissions.includes("Passedout Process")
                                ) {
                                  CommonMessage("error", "Access Denied");
                                  return;
                                }
                                if (record.user_edit_access === "no") {
                                  CommonMessage(
                                    "error",
                                    "Candidate is assigned to another branch",
                                  );
                                  return;
                                }
                                if (
                                  record.status === "Completed" &&
                                  !permissions.includes(
                                    "Update Passedout Process",
                                  )
                                ) {
                                  CommonMessage("error", "Access Denied");
                                  return;
                                }
                                getParticularCustomerDetails(record?.id);
                                setDrawerContentStatus("Passedout Process");
                                setIsStatusUpdateDrawer(true);
                              }}
                            >
                              {record.status === "Completed"
                                ? "Update Certificate"
                                : "Passedout process"}
                            </button>
                          </Col>

                          {record.status === "Completed" && (
                            <Col span={12}>
                              <div className="customers_classcompleted_container">
                                <BsPatchCheckFill color="#3c9111" />
                                <p className="customers_classgoing_completedtext">
                                  Course Completed
                                </p>
                              </div>
                            </Col>
                          )}
                        </>
                      ) : (
                        ""
                      )}

                      <Col span={12}>
                        <Checkbox
                          className="customers_statuscheckbox"
                          checked={false}
                          onChange={(e) => {
                            if (record.status === "Form Pending") {
                              CommonMessage(
                                "warning",
                                "Form not submitted yet",
                              );
                            } else if (record.status === "Awaiting Finance") {
                              CommonMessage(
                                "warning",
                                "Payment not verified yet",
                              );
                            } else {
                              if (!permissions.includes("Others Checkbox")) {
                                CommonMessage("error", "Access Denied");
                                return;
                              }
                              if (record.user_edit_access === "no") {
                                CommonMessage(
                                  "error",
                                  "Candidate is assigned to another branch",
                                );
                                return;
                              }
                              getParticularCustomerDetails(record?.id);
                              setDrawerContentStatus("Others");
                              setIsStatusUpdateDrawer(true);
                            }
                          }}
                        >
                          Others
                        </Checkbox>
                      </Col>
                    </Row>
                  )}
                </>
              }
            >
              <span style={{ display: "inline-flex", alignItems: "center" }}>
                <CustomerStatusRenderer
                  text={text}
                  record={record}
                  classPercent={classPercent}
                  showCopy={false}
                />
              </span>
            </Tooltip>
            {(record?.status === "Form Pending" || text === "Form Pending") && (
              <CopyFormLink record={record} />
            )}
            {record.status === "Completed" ? (
              <Tooltip placement="top" title="View Certificate">
                <GrCertificate
                  size={14}
                  color="#5a5858"
                  className="customers_formlink_copybutton"
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    handleViewCert(record.id);
                    setCertificateName(record.name);
                  }}
                />
              </Tooltip>
            ) : (
              ""
            )}
            {record.status == "Class Going" ? (
              <Tooltip placement="top" title="Linkedin CheckIn">
                <FaLinkedinIn
                  size={14}
                  color="#0a66c2"
                  className="customers_formlink_copybutton"
                  style={{
                    cursor: "pointer",
                    marginTop: "-2px",
                    flexShrink: 0,
                  }}
                  onClick={() => {
                    getParticularCustomerDetails(record?.id);
                    setDrawerContentStatus("Pre Certificate");
                    setIsStatusUpdateDrawer(true);
                    return;
                  }}
                />
              </Tooltip>
            ) : (
              ""
            )}
            {record?.status === "Awaiting Class" &&
              permissions.includes("Approve Trainer") && (
                <Tooltip
                  placement="top"
                  title={"Move to Trainer Approval"}
                  trigger={["hover", "click"]}
                >
                  <SlActionUndo
                    size={14}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      setIsOpenRevertModal(true);
                      setCustomerDetails(record);
                    }}
                  />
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
      width: 140,
      fixed: "right",
      render: (text, record) => {
        return (
          <div className="trainers_actionbuttonContainer">
            {permissions.includes("Update Customer") && (
              <AiOutlineEdit
                size={18}
                className="trainers_action_icons"
                onClick={() => handleEdit(record)}
              />
            )}

            <Tooltip
              placement="top"
              title="View Details"
              trigger={["hover", "click"]}
            >
              <FaRegEye
                size={15}
                className="trainers_action_icons"
                onClick={() => {
                  setIsOpenDetailsDrawer(true);
                  setCustomerId(record?.id);
                }}
              />
            </Tooltip>

            {permissions.includes("Send Email") && (
              <Tooltip
                placement="top"
                title="Send Email"
                trigger={["hover", "click"]}
              >
                <LuSend
                  size={15}
                  className="trainers_action_icons"
                  onClick={() => {
                    setIsOpenEmailTemplateDrawer(true);
                    setDrawerContentStatus("Send Email");
                    getParticularCustomerDetails(record?.id);
                  }}
                />
              </Tooltip>
            )}

            <Tooltip
              placement="top"
              title="View Customer History"
              trigger={["hover", "click"]}
            >
              <LuFileClock
                size={15}
                className="trainers_action_icons"
                onClick={() => {
                  setSelectedHistoryCustomerId(record?.id);
                  setIsOpenCustomerHistoryDrawer(true);
                }}
              />
            </Tooltip>
          </div>
        );
      },
    },
  ];

  //table column filteration
  const hideTrainerStatuses = [
    "Form Pending",
    "Awaiting Finance",
    "Payment Rejected",
    "Awaiting Verify",
  ];

  const showComments = ["Awaiting Trainer Verify", "Trainer Approval"];

  const getFilteredColumns = (cols) => {
    return (cols || []).filter((col) => {
      // RA column
      if (
        col.key === "ra_name" &&
        (bucketStatus === null ||
          bucketStatus === "" ||
          status === "Videos Given" ||
          status === "Demo Completed" ||
          (bucketStatus === "Student Onboarding" &&
            (status === "" ||
              status === null ||
              status === "Form Pending" ||
              status === "Awaiting Finance" ||
              status === "Awaiting Verify")))
      ) {
        return false;
      }

      // Trainer-related columns
      if (
        ["hr_name", "trainer_name", "commercial_percentage"].includes(
          col.key,
        ) &&
        (bucketStatus === "" ||
          bucketStatus === null ||
          status === "Videos Given" ||
          status === "Demo Completed" ||
          (bucketStatus === "Student Onboarding" && status === "") ||
          hideTrainerStatuses.includes(status) ||
          trainerSubbucketStatus === "Awaiting Trainer" ||
          trainerSubbucketStatus === "Trainer Rejected")
      ) {
        return false;
      }

      // Review Status
      if (
        col.key === "review_status" &&
        (bucketStatus === null ||
          bucketStatus === "" ||
          bucketStatus === "Student Onboarding" ||
          status === "Demo Completed" ||
          status === "Videos Given")
      ) {
        return false;
      }

      // Trainer Mapping Comments
      if (col.key === "trainer_mapping_comments") {
        return showComments.includes(trainerSubbucketStatus);
      }

      // Class Scheduled Date
      if (col.key === "class_scheduled_at" && status !== "Class Scheduled") {
        return false;
      }

      //rejected trainer start
      if (
        col.key === "last_rejected_trainer_name" &&
        trainerSubbucketStatus !== "Trainer Rejected"
      ) {
        return false;
      }
      if (
        col.key === "last_rejected_trainer_commercial_percentage" &&
        trainerSubbucketStatus !== "Trainer Rejected"
      ) {
        return false;
      }
      if (
        col.key === "last_trainer_rejected_reason" &&
        trainerSubbucketStatus !== "Trainer Rejected"
      ) {
        return false;
      }
      //rejected trainer end
      if (
        col.key === "approval_rejected_reason" &&
        trainerSubbucketStatus !== "Approval Rejected"
      ) {
        return false;
      }

      return true;
    });
  };

  const [columns, setColumns] = useState(
    nonChangeColumns.map((col) => ({ ...col, isChecked: true })),
  );
  const [tableColumns, setTableColumns] = useState(nonChangeColumns);
  const [customersData, setCustomersData] = useState([]);

  // Drawer columns filtered by current bucket/status
  const drawerColumns = getFilteredColumns(columns);

  const handleSetDrawerColumns = (updatedDrawerColumnsOrUpdater) => {
    setColumns((prevColumns) => {
      const currentDrawerColumns = getFilteredColumns(prevColumns);
      const updatedDrawerColumns =
        typeof updatedDrawerColumnsOrUpdater === "function"
          ? updatedDrawerColumnsOrUpdater(currentDrawerColumns)
          : updatedDrawerColumnsOrUpdater;

      let drawerIdx = 0;
      const updatedColumns = prevColumns.map((col) => {
        const isDrawerCol = currentDrawerColumns.some((c) => c.key === col.key);
        if (isDrawerCol && drawerIdx < updatedDrawerColumns.length) {
          const replacement = updatedDrawerColumns[drawerIdx];
          drawerIdx++;
          return replacement;
        }
        return col;
      });

      if (drawerIdx < updatedDrawerColumns.length) {
        updatedColumns.push(...updatedDrawerColumns.slice(drawerIdx));
      }

      return updatedColumns;
    });
  };

  useEffect(() => {
    if (drawerColumns.length > 0) {
      const allChecked = drawerColumns.every((col) => col.isChecked);
      setCheckAll(allChecked);
    } else {
      setCheckAll(false);
    }
  }, [drawerColumns]);

  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    setLoginUserId(convertAsJson?.user_id);
    setTimeout(() => {
      getTableColumnsData(convertAsJson?.user_id);
    }, 300);

    setTableColumns(nonChangeColumns);
  }, [permissions]);

  useEffect(() => {
    if (childUsers.length > 0 && !mounted.current) {
      mounted.current = true;
      setSubUsers(downlineUsers);
      getAllDownlineUsersData(null);
    }
  }, [childUsers]);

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
        setDefaultAllDownliners(downliners_ids);
        rerunCustomerFilters(data, downliners_ids);
      } catch (error) {
        console.log("all downlines error", error);
      }
    };

    window.addEventListener("notificationFilter", handler);
    return () => window.removeEventListener("notificationFilter", handler);
  }, []);

  const rerunCustomerFilters = (stateData, downliners) => {
    console.log("location state dataaa", stateData);
    const PreviousAndCurrentDate = getPreviousYearDec26ToCurrentYearDec25();

    const receivedValueFromDashboard = stateData?.status || null;
    const receivedStartDateFromDashboard = stateData?.startDate || null;
    const receivedEndDateFromDashboard = stateData?.endDate || null;
    const receivedSwapFromNotification = stateData?.payment_swap || null;

    setStatus(
      receivedValueFromDashboard
        ? receivedValueFromDashboard === "Trainer Rejected"
          ? "Awaiting Trainer"
          : receivedValueFromDashboard
        : "",
    );

    if (
      receivedValueFromDashboard == "Awaiting Trainer" ||
      receivedValueFromDashboard == "Trainer Rejected" ||
      receivedValueFromDashboard == "Awaiting Class" ||
      receivedValueFromDashboard == "Class Scheduled" ||
      receivedValueFromDashboard == "Class Going"
    ) {
      scroll(600);
    }
    if (
      receivedValueFromDashboard == "Passedout process" ||
      receivedValueFromDashboard == "Escalated" ||
      receivedValueFromDashboard == "Others" ||
      receivedValueFromDashboard == "Completed"
    ) {
      scroll(1200);
    }

    if (receivedStartDateFromDashboard) {
      setSelectedDates([
        receivedStartDateFromDashboard,
        receivedEndDateFromDashboard,
      ]);
    } else {
      setSelectedDates(PreviousAndCurrentDate);
    }

    if (receivedSwapFromNotification) {
      setIsSwap(receivedSwapFromNotification);
    }

    fetchCustomersData({
      startDate: receivedStartDateFromDashboard
        ? receivedStartDateFromDashboard
        : PreviousAndCurrentDate[0],
      endDate: receivedEndDateFromDashboard
        ? receivedEndDateFromDashboard
        : PreviousAndCurrentDate[1],
      dateType: "Updated",
      search: null,
      regionId: null,
      branchId: null,
      modeOfTraining: null,
      origin: null,
      bucketStatus: null,
      status: receivedValueFromDashboard
        ? receivedValueFromDashboard === "Trainer Rejected"
          ? ["Trainer Rejected"]
          : receivedValueFromDashboard
        : null,
      classGoingSubBucketStatus: null,
      downliners: downliners,
      page: 1,
      limit: 10,
    });
  };

  const getAllDownlineUsersData = async (user_id, isRefresh = false) => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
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
      rerunCustomerFilters(isRefresh ? null : location.state, downliners_ids);
    } catch (error) {
      console.log("all downlines error", error);
    }
  };

  const fetchCustomersData = (overrides = {}) => {
    getCustomersData(
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.dateType !== undefined ? overrides.dateType : dateFilterType,
      overrides.search !== undefined ? overrides.search : searchValue,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      overrides.modeOfTraining !== undefined
        ? overrides.modeOfTraining
        : modeOfTrainingFilterId,
      overrides.origin !== undefined ? overrides.origin : selectedOrigin,
      overrides.bucketStatus !== undefined
        ? overrides.bucketStatus
        : bucketStatus,
      overrides.status !== undefined
        ? overrides.status
        : trainerSubbucketStatus
          ? trainerSubbucketStatus
          : status,
      overrides.classGoingSubBucketStatus !== undefined
        ? overrides.classGoingSubBucketStatus
        : classGoingSubBucketStatus,
      overrides.downliners !== undefined ? overrides.downliners : allDownliners,
      overrides.page !== undefined ? overrides.page : pagination?.page || 1,
      overrides.limit !== undefined ? overrides.limit : pagination?.limit || 10,
    );
  };

  const getCustomersData = async (
    startDate,
    endDate,
    date_type,
    searchvalue,
    regionId,
    branchId,
    modeOfTraining,
    origin,
    bucketStatus,
    customerStatus,
    class_going_sub_bucket_status,
    downliners,
    pageNumber,
    limit,
  ) => {
    setLoading(true);

    // const region_data = branch_options
    //   .filter((f) => f.checked === true)
    //   .map((f) => f.name);
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    const login_user_id = convertAsJson?.user_id || "";

    const payload = {
      ...(searchvalue && { search_filter: searchvalue }),
      from_date: startDate,
      to_date: endDate,
      date_type: date_type,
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
      ...(modeOfTraining && {
        bucket: modeOfTraining == 1 ? "Online" : "Classroom",
      }),
      ...(origin && { domain: origin }),
      ...(customerStatus && {
        status: customerStatus,
      }),
      ...(class_going_sub_bucket_status &&
        customerStatus == "Class Going" && {
          class_going_sub_bucket: class_going_sub_bucket_status,
        }),
      user_ids: downliners,
      // ...(region_data.includes("Classroom") && region_data.includes("Online")
      //   ? {}
      //   : region_data.includes("Classroom")
      //     ? { region: "Classroom" }
      //     : region_data.includes("Online")
      //       ? { region: "Online" }
      //       : {}),
      ...(bucketStatus && { bucket_status: bucketStatus }),
      logged_in_user_id: convertAsJson?.user_id || "",
      page: pageNumber,
      limit: limit,
    };

    try {
      const response = await getCustomers(payload);
      console.log("customers response", response);
      const customers = response?.data?.data?.customers || [];
      const pagination = response?.data?.data?.pagination;

      setCustomersData(customers);
      setPagination({
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages: pagination.totalPages,
      });
      setCustomerBucketStatusCount(
        response?.data?.data?.bucket_status_count || null,
      );
      setRegionCounts(response?.data?.data?.regoin_count || null);
      setRegionAndBranchWiseCounts(response?.data?.data?.branch_counts || []);
      setCustomerStatusCount(
        response?.data?.data?.customer_status_count || null,
      );
      setClassGoingCounts(
        response?.data?.data?.class_going_sub_bucket_count || null,
      );
    } catch (error) {
      setRegionCounts(null);
      setRegionAndBranchWiseCounts([]);
      setCustomerStatusCount(null);
      setClassGoingCounts(null);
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

      const filterPage = data.find((f) => f.page_name === "Customers");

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
              width: original.width,
              fixed: original.fixed,
              hidden: original.hidden,
              render: original.render,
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

  const updateTableColumnsData = async () => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const payload = {
      user_id: convertAsJson?.user_id,
      page_name: "Customers",
      column_names: columns,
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
    setIsStatusUpdateDrawerLoading(true);
    try {
      const response = await getCustomerById(customer_Id);
      console.log("particular customer response", response);
      const customer_details = response?.data?.data;
      setCustomerDetails(customer_details);
    } catch (error) {
      console.log("getcustomer by id error", error);
      setCustomerDetails(null);
    } finally {
      setIsStatusUpdateDrawerLoading(false);
    }
  };

  const handlePaginationChange = ({ page, limit }) => {
    fetchCustomersData({ page: page, limit: limit });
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
      fetchCustomersData({
        search: "",
        pageNumber: 1,
      });
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchCustomersData({
        search: input,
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
      fetchCustomersData({ downliners: downliners_ids, page: 1 });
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
          setFilterBranchOptions(reordered);
        } else {
          setFilterBranchOptions(branch_data);
          setSelectedBranchId(branch_data[0]?.id);
        }
      } else {
        setFilterBranchOptions([]);
      }
    } catch (error) {
      setFilterBranchOptions([]);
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

  const handleEdit = (item) => {
    setCustomerId(item?.id);
    setIsOpenEditDrawer(true);
  };

  //main bucket handling
  const handleMainBucketChange = (bucketValue) => {
    if (bucketStatus === bucketValue) {
      return;
    }

    setBucketStatus(bucketValue);
    setStatus("");
    setTrainerSubbucketsStatus("");
    setPagination({
      page: 1,
    });

    fetchCustomersData({
      bucketStatus: bucketValue || null,
      status: null,
      page: 1,
    });
  };

  //status bucket handling
  const handleBucketClick = (config) => {
    // Already selected
    if (status === config.value) {
      return;
    }

    // Run any additional action
    const extraOverrides = config.onClick?.() || {};

    // API parameters
    const overrides = {
      status: config.value,
      page: 1,
      ...extraOverrides,
    };

    // Update selected status
    setStatus(config.value);
    setTrainerSubbucketsStatus("");

    // Reset pagination
    setPagination({
      page: 1,
    });

    // Fetch customers
    fetchCustomersData(overrides);
  };

  // ============================================================
  // PAYMENT VERIFY / PAYMENT REJECTED CLICK
  // ============================================================

  const handlePaymentStatusClick = () => {
    // Don't do anything if already selected
    if (status === "Awaiting Finance" || status === "Payment Rejected") {
      return;
    }

    const newStatus = isSwap ? "Payment Rejected" : "Awaiting Finance";

    setStatus(newStatus);
    setTrainerSubbucketsStatus("");

    setPagination({
      page: 1,
    });

    fetchCustomersData({
      status: newStatus,
      page: 1,
    });
  };

  // ============================================================
  // PAYMENT SWAP ICON CLICK
  // ============================================================

  const handlePaymentSwap = (e) => {
    // Prevent parent div click
    e.stopPropagation();

    const newSwap = !isSwap;

    const newStatus = newSwap ? "Payment Rejected" : "Awaiting Finance";

    // Update swap state
    setIsSwap(newSwap);

    // Update status
    setStatus(newStatus);
    setTrainerSubbucketsStatus("");

    // Reset pagination
    setPagination({
      page: 1,
    });

    // Fetch customers
    fetchCustomersData({
      status: newStatus,
      page: 1,
    });
  };

  // Assign Trainer Sub Buckets Handling
  const handleTrainerSubbucketClick = (config) => {
    if (trainerSubbucketStatus === config.value) {
      return;
    }

    setTrainerSubbucketsStatus(config.value);

    setPagination({
      page: 1,
    });

    fetchCustomersData({
      status: config.value,
      page: 1,
    });
  };
  //=============================

  // Class Going Sub Buckets Handling
  const handleClassGoingSubbucketClick = (config) => {
    if (classGoingSubBucketStatus === config.value) {
      return;
    }

    setClassGoingSubBucketStatus(config.value);

    setPagination({
      page: 1,
    });

    fetchCustomersData({
      classGoingSubBucketStatus: config.value,
      page: 1,
    });
  };
  //================================================
  const formReset = () => {
    setIsOpenDetailsDrawer(false);
    setIsOpenFilterDrawer(false);
    setCustomerDetails(null);
  };

  const handleRefresh = () => {
    setBucketStatus("");
    setStatus("");
    setSearchValue("");
    setSelectedUserId([]);
    prevSelectedUserIdRef.current = "[]";
    setSelectedRegionId(null);
    setFilterBranchOptions([]);
    setSelectedBranchId(null);
    setSubUsers(downlineUsers);
    setSelectedOrigin("");
    setModeOfTrainingFilterId(null);
    setTrainerSubbucketsStatus("");
    setClassGoingSubBucketStatus("");
    setDateFilterType("Updated");
    setIsSwap(false);
    const PreviousAndCurrentDate = getPreviousYearDec26ToCurrentYearDec25();
    setSelectedDates(PreviousAndCurrentDate);
    setPagination({
      page: 1,
    });
    getAllDownlineUsersData(null, true);
  };

  const handleViewCert = async (customer_id) => {
    const payload = {
      customer_id: customer_id ? customer_id : customerDetails.id,
    };
    try {
      const response = await viewCertForCustomer(payload);
      console.log("cert response", response);
      const htmlTemplate = response?.data?.data?.html_template;
      setCertHtmlContent(htmlTemplate);
      setTimeout(() => {
        setIsOpenViewCertModal(true);
      }, 300);
    } catch (error) {
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }
  };

  const handleStatusMismatch = () => {
    CommonMessage("error", "Status Mismatch. Contact Support Team");
  };

  const updateStatusDrawerReset = () => {
    setIsStatusUpdateDrawer(false);
    setCustomerDetails(null);
    setDrawerContentStatus("");
    setTimeout(() => {
      setUpdateButtonLoading(false);
    }, 300);
    //student verify
    //assign trainer
    //verify trainer
    setRejectButtonLoader(false);
    //class schedule
    //class going
    //feedback
    setCertificateName("");
  };

  const handleVerifyReview = async () => {
    setVerifyButtonLoading(true);
    const payload = {
      customer_id: customerDetails?.id,
      type: reviewModalTitle.includes("Google") ? "Google" : "Linkedin",
      is_verified: 1,
      verified_by: loginUserId,
      verified_date: formatToBackendIST(new Date()),
    };
    try {
      await verifyReview(payload);
      setTimeout(() => {
        setIsOpenReviewScreenshotModal(false);
        setReviewScreenshot("");
        setReviewModalTitle("");
        setVerifyButtonLoading(false);
        CommonMessage("success", "Review Verified");
        fetchCustomersData({});
      }, 300);
    } catch (error) {
      setVerifyButtonLoading(false);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }
  };

  const filteredTableColumns = getFilteredColumns(tableColumns);

  //download handling
  const handleDownload = async () => {
    setDownloadLoading(true);

    const googleReview = {
      title: "Google Review",
      key: "google_review",
      dataIndex: "google_review",
    };

    const linkedinReview = {
      title: "Linkedin Review",
      key: "linkedin_review",
      dataIndex: "linkedin_review",
    };

    // Apply the same column visibility logic
    const filteredDownloadColumns = getFilteredColumns(nonChangeColumns);

    const alterColumns = filteredDownloadColumns
      // Remove Action and Review Status columns
      .filter((col) => col.title !== "Action" && col.title !== "Review Status")
      // Insert Google Review & Linkedin Review after TR Number
      .flatMap((col) => {
        if (col.key === "commercial_percentage") {
          return [col, googleReview, linkedinReview];
        }

        return [col];
      });

    console.log("alterColumns", alterColumns);

    const payload = {
      ...(searchValue && { search_filter: searchValue }),
      from_date: selectedDates[0],
      to_date: selectedDates[1],
      date_type: dateFilterType,
      ...(selectedRegionId && { region_id: selectedRegionId }),
      ...(selectedBranchId && { branch_id: selectedBranchId }),
      ...(modeOfTrainingFilterId && {
        bucket: modeOfTrainingFilterId == 1 ? "Online" : "Classroom",
      }),
      ...(selectedOrigin && { domain: selectedOrigin }),
      ...(status && {
        status: status,
      }),
      ...(classGoingSubBucketStatus &&
        status === "Class Going" && {
          class_going_sub_bucket: classGoingSubBucketStatus,
        }),
      user_ids:
        selectedRegionId || selectedBranchId
          ? defaultAllDownliners
          : allDownliners,
      ...(bucketStatus && { bucket_status: bucketStatus }),
    };

    try {
      const response = await getCustomers(payload);

      console.log("customers download response", response);

      const download_data = response?.data?.data?.customers || [];

      if (download_data.length >= 1) {
        DownloadTableAsCSV(
          download_data,
          alterColumns,
          `${moment(selectedDates[0]).format("DD-MM-YYYY")} to ${moment(
            selectedDates[1],
          ).format("DD-MM-YYYY")} Customers.csv`,
          false,
          true,
        );
      } else {
        CommonMessage("error", "No Data Found");
      }

      setDownloadLoading(false);
    } catch (error) {
      setDownloadLoading(false);
      console.log("received payments error", error);
    }
  };

  return (
    <div>
      <div
        className="settings_tabbutton_maincontainer"
        style={{ marginBottom: "0px" }}
      >
        <ScrollableTabContainer>
          {mainBuckets.map((bucket) => {
            const isActive = bucketStatus === bucket.value;

            const countSource =
              bucket.value === ""
                ? customerStatusCount
                : customerBucketStatusCount;

            const count = countSource?.[bucket.countKey] ?? "-";

            return (
              <div
                key={bucket.value || "all"}
                className={isActive ? bucket.activeClass : bucket.inactiveClass}
                onClick={() => handleMainBucketChange(bucket.value)}
              >
                <p>
                  {bucket.label} ( {count} )
                </p>
              </div>
            );
          })}
        </ScrollableTabContainer>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <Tooltip placement="top" title="Refresh">
            <Button
              className="leadmanager_refresh_button"
              onClick={handleRefresh}
            >
              <RedoOutlined className="refresh_icon" />
            </Button>
          </Tooltip>
        </div>
      </div>

      <Row
        style={{
          paddingTop: "8px",
          marginBottom: "4px",
          flexWrap: "nowrap",
          overflowX: "auto",
          paddingBottom: "4px",
        }}
        justify="space-between"
        align="middle"
        gutter={12}
      >
        <Col flex="1 1 0%" style={{ minWidth: 0 }}>
          <Row gutter={10} align="middle" wrap={false}>
            <Col
              flex={isVeryLargeScreen ? "0 1 260px" : "0 1 210px"}
              style={{ minWidth: "130px" }}
            >
              <div
                className="overallduecustomers_filterContainer"
                style={{ marginBottom: "0px" }}
              >
                {/* Search Input */}
                <CommonOutlinedInput
                  label={"Search..."}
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
                          fetchCustomersData({ search: null, page: 1 });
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
                    padding: searchValue
                      ? "0px 26px 0px 0px"
                      : "0px 8px 0px 0px",
                  }}
                  onChange={handleSearch}
                  value={searchValue}
                />
              </div>
            </Col>

            {permissions.includes("User-Wise Filtering") && (
              <Col
                flex={isVeryLargeScreen ? "0 1 280px" : "0 1 190px"}
                style={{ minWidth: "130px" }}
              >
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

            {isLargeScreen && (
              <Col
                flex={isVeryLargeScreen ? "0 1 230px" : "0 1 190px"}
                style={{ minWidth: "150px" }}
              >
                <CommonSelectField
                  width="100%"
                  height="33px"
                  label="Select Mode Of Training"
                  labelMarginTop="0px"
                  labelFontSize="11px"
                  options={modeOfTrainingOptions}
                  onChange={(e) => {
                    const value = e.target.value;
                    setModeOfTrainingFilterId(value);
                    setPagination({
                      page: 1,
                    });
                    fetchCustomersData({
                      modeOfTraining: value,
                      page: 1,
                    });
                  }}
                  value={modeOfTrainingFilterId}
                  disableClearable={false}
                />
              </Col>
            )}

            <Col flex="0 0 auto">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  flexWrap: "nowrap",
                }}
              >
                <div
                  style={{
                    width: isVeryLargeScreen ? "300px" : "255px",
                    flexShrink: 0,
                  }}
                >
                  <CommonMuiCustomDatePicker
                    label={`Filter by ${dateFilterType === "Created" ? "Joining Date" : "Last Updated By"}`}
                    width="100%"
                    value={selectedDates}
                    onDateChange={(dates) => {
                      setSelectedDates(dates);
                      setPagination({
                        page: 1,
                      });
                      fetchCustomersData({
                        startDate: dates[0],
                        endDate: dates[1],
                        page: 1,
                      });
                    }}
                  />
                </div>

                <div>
                  <Flex
                    justify="center"
                    align="center"
                    style={{ whiteSpace: "nowrap" }}
                  >
                    <Tooltip
                      placement="bottomLeft"
                      color="#fff"
                      title={
                        <Radio.Group
                          value={dateFilterType}
                          onChange={(e) => {
                            console.log(e.target.value);
                            setDateFilterType(e.target.value);
                            setPagination({
                              page: 1,
                            });
                            fetchCustomersData({
                              dateType: e.target.value,
                              page: 1,
                            });
                          }}
                        >
                          <Radio
                            value="Updated"
                            className="customers_datetypefilter_radio"
                            style={{
                              marginTop: "6px",
                              marginBottom: "12px",
                              fontSize: "12px",
                            }}
                          >
                            Filter by Last Updated By
                          </Radio>
                          <Radio
                            value="Created"
                            style={{ marginBottom: "12px", fontSize: "12px" }}
                          >
                            Filter by Joining Date
                          </Radio>
                        </Radio.Group>
                      }
                    >
                      <Button
                        className="customer_trainermappingfilter_container"
                        style={{
                          // borderLeftColor: isTrainerSelectFocused && "#5b69ca",
                          height: "35px",
                        }}
                      >
                        <IoFilter size={16} />
                      </Button>
                    </Tooltip>
                  </Flex>
                </div>
              </div>
            </Col>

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
                        count={isLargeScreen ? 1 : 2}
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
                        gap: "16px",
                        maxHeight: "420px",
                        overflowY: "auto",
                        padding: "20px",
                      }}
                    >
                      {!isLargeScreen && (
                        <CommonSelectField
                          width="100%"
                          height="33px"
                          label="Select Mode Of Training"
                          labelMarginTop="0px"
                          labelFontSize="11px"
                          options={modeOfTrainingOptions}
                          onChange={(e) => {
                            const value = e.target.value;
                            setModeOfTrainingFilterId(value);
                            setPagination({
                              page: 1,
                            });
                            fetchCustomersData({
                              modeOfTraining: value,
                              page: 1,
                            });
                          }}
                          value={modeOfTrainingFilterId}
                          disableClearable={false}
                        />
                      )}
                      <CommonSelectField
                        width="100%"
                        height="33px"
                        label="Select Origin"
                        labelMarginTop="0px"
                        labelFontSize="11px"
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
                          setPagination({
                            page: 1,
                          });
                          fetchCustomersData({
                            origin: e.target.value,
                            page: 1,
                          });
                        }}
                        value={selectedOrigin}
                        disableClearable={false}
                      />{" "}
                    </div>
                  </div>
                }
              >
                <Button
                  // type="primary"
                  icon={<IoFilter size={15} />}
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
          flex="none"
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "12px",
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

          {permissions.includes("Download Customers Data") && (
            <Tooltip placement="top" title="Download">
              <Button
                className="reports_download_button"
                onClick={handleDownload}
                disabled={downloadLoading}
              >
                <DownloadOutlined size={10} className="download_icon" />
              </Button>
            </Tooltip>
          )}
        </Col>
      </Row>

      {(permissions.includes("Region-Wise Filtering") ||
        permissions.includes("Branch-Wise Filtering") ||
        permissions.includes("Show Region Summary")) && (
        <div
          className="adm_region_branch_card"
          style={{ marginTop: "14px", marginBottom: "10px" }}
        >
          {(permissions.includes("Region-Wise Filtering") ||
            permissions.includes("Show Region Summary")) && (
            <div className="adm_summary_row">
              <div className="adm_summary_left">
                <span className="adm_summary_label">REGION SUMMARY</span>
                {[...regionAndBranchWiseCounts]
                  .sort((a, b) => {
                    const order = { 3: 1, 1: 2, 2: 3 };
                    return (
                      (order[a.region_id] ?? 99) - (order[b.region_id] ?? 99)
                    );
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
                          setPagination({
                            page: 1,
                            limit: pagination.limit,
                          });
                          if (nextRegion) {
                            getUsersData(nextRegion, null);
                            getBranchesData(nextRegion);
                          } else {
                            setFilterBranchOptions([]);
                            setSubUsers(downlineUsers);
                          }
                          fetchCustomersData({
                            regionId: nextRegion,
                            branchId: null,
                            downliners: defaultAllDownliners,
                            page: 1,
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
                      setFilterBranchOptions([]);
                      setSubUsers(downlineUsers);
                      setPagination({
                        page: 1,
                        limit: pagination.limit,
                      });
                      fetchCustomersData({
                        regionId: null,
                        branchId: null,
                        downliners: defaultAllDownliners,
                        page: 1,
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
                            setPagination({
                              page: 1,
                              limit: pagination.limit,
                            });
                            getUsersData(selectedRegionId, nextBranch);
                            fetchCustomersData({
                              branchId: nextBranch,
                              downliners: defaultAllDownliners,
                              page: 1,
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

      {bucketStatus !== "" && bucketStatus !== null && (
        <Row gutter={12} className="customer_regionsummary_row_container">
          <Col span={24}>
            <div
              className="customers_scroll_wrapper"
              style={{
                flex: "0 1 auto",
                width: "auto",
                minWidth: 0,
                display: "flex",
                alignItems: "center",
                gap: "10px",
                marginTop: "0px",
                marginBottom: "0px",
              }}
            >
              <button
                onClick={() => scroll(-350)}
                className="customer_statusscroll_button"
                style={{
                  flexShrink: 0,
                  display: showLeftScroll ? "flex" : "none",
                }}
              >
                <IoMdArrowDropleft size={25} />
              </button>
              <div
                className="customers_status_mainContainer"
                ref={scrollRef}
                onScroll={checkScrollButtons}
                style={{
                  flex: "0 1 auto",
                  minWidth: 0,
                }}
              >
                {currentBucketConfigs.map((config, index) => {
                  // ========================================================
                  // PAYMENT VERIFY / PAYMENT REJECTED
                  // ========================================================

                  if (config.type === "payment") {
                    const isPaymentRejected = isSwap;

                    const paymentLabel = isPaymentRejected
                      ? "Payment Rejected"
                      : "Payment Verify";

                    const paymentCount = isPaymentRejected
                      ? customerStatusCount?.payment_rejected
                      : customerStatusCount?.awaiting_finance;

                    const isPaymentActive =
                      status === "Awaiting Finance" ||
                      status === "Payment Rejected";

                    const activeClass = isPaymentRejected
                      ? "customers_active_paymentreject_container"
                      : "customers_active_awaitfinance_container";

                    const inactiveClass = isPaymentRejected
                      ? "customers_paymentreject_container"
                      : "customers_awaitfinance_container";

                    return (
                      <div
                        key={index}
                        className={
                          isPaymentActive ? activeClass : inactiveClass
                        }
                        onClick={handlePaymentStatusClick}
                      >
                        <p>
                          {paymentLabel} ({paymentCount ?? "-"})
                        </p>

                        <MdOutlineSwapVert
                          size={19}
                          style={{
                            cursor: "pointer",
                            transition: "transform 0.3s ease",
                            transform: isSwap
                              ? "rotate(180deg)"
                              : "rotate(0deg)",
                          }}
                          onClick={handlePaymentSwap}
                        />
                      </div>
                    );
                  }

                  // ========================================================
                  // NORMAL BUCKETS
                  // ========================================================

                  const isActive = status === config.value;

                  const count = customerStatusCount?.[config.countKey] ?? "-";

                  return (
                    <div
                      key={index}
                      className={
                        isActive ? config.activeClass : config.inactiveClass
                      }
                      onClick={() => handleBucketClick(config)}
                    >
                      <p>
                        {`${config.label} (${count})`}
                        {/* {config.label} ({count}) */}
                      </p>
                    </div>
                  );
                })}
              </div>
              <button
                onClick={() => scroll(350)}
                className="customer_statusscroll_button"
                style={{
                  flexShrink: 0,
                  display: showRightScroll ? "flex" : "none",
                }}
              >
                <IoMdArrowDropright size={25} />
              </button>
            </div>
          </Col>
        </Row>
      )}

      {status === "assign_trainer" && (
        <Row
          style={{
            marginBottom: "22px",
            gap: "12px",
            paddingLeft: "12px",
          }}
        >
          {trainerSubbucketConfigs.map((config) => {
            const isActive = trainerSubbucketStatus === config.value;

            const count = customerStatusCount?.[config.countKey] ?? "-";

            return (
              <div
                key={config.value}
                className={isActive ? config.activeClass : config.inactiveClass}
                onClick={() => handleTrainerSubbucketClick(config)}
              >
                <p className="customers_verify_trainer_label">
                  <span className="customers_verify_trainer_text">
                    {`${config.label} `}

                    {config.role && (
                      <span
                        className={
                          config.role === "RM"
                            ? "customers_rm_label"
                            : "customers_cfo_label"
                        }
                      >
                        ({config.role})
                      </span>
                    )}
                  </span>

                  <span
                    className={
                      config.role ? "customers_verify_trainer_count" : ""
                    }
                    style={
                      config.label === "Trainer Approval" ||
                      config.label === "Approval Rejected"
                        ? { marginLeft: "36px" }
                        : config.label === "Awaiting Trainer" ||
                            config.label === "Trainer Rejected"
                          ? { marginLeft: "3px" }
                          : {}
                    }
                  >
                    {`( ${count} )`}
                  </span>
                </p>
              </div>
            );
          })}
        </Row>
      )}

      {status === "Class Going" && (
        <Row
          style={{
            marginBottom: "22px",
            gap: "12px",
            paddingLeft: "12px",
          }}
        >
          {classGoingSubbucketConfigs.map((config) => {
            const isActive = classGoingSubBucketStatus === config.value;

            const count = classGoingCounts?.[config.countKey] ?? 0;

            return (
              <div
                key={config.value}
                className={isActive ? config.activeClass : config.inactiveClass}
                onClick={() => handleClassGoingSubbucketClick(config)}
                style={{
                  cursor: "pointer",
                }}
              >
                <p>
                  {config.label} ({count})
                </p>
              </div>
            );
          })}
        </Row>
      )}

      <div style={{ marginTop: bucketStatus ? "0px" : "23px" }}>
        <CommonTable
          // scroll={{ x: 2350 }}
          scroll={{
            x: filteredTableColumns.reduce(
              (total, col) => total + (col.width || 150),
              0,
            ),
          }}
          columns={filteredTableColumns}
          dataSource={customersData}
          dataPerPage={10}
          loading={loading}
          checkBox="false"
          size="small"
          className="questionupload_table"
          onPaginationChange={handlePaginationChange} // callback to fetch new data
          limit={pagination.limit} // page size
          page_number={pagination.page} // current page
          totalPageNumber={pagination.total} // total rows
        />
      </div>

      <Drawer
        title="Candidate Details"
        open={isOpenDetailsDrawer}
        onClose={() => {
          setIsOpenDetailsDrawer(false);
          setCustomerId(null);
        }}
        width="50%"
        style={{ position: "relative", padding: "0px" }}
      >
        {isOpenDetailsDrawer ? (
          <ParticularCustomerDetails customerId={customerId} />
        ) : (
          ""
        )}
      </Drawer>

      <Drawer
        title="Update Candidate Details"
        open={isOpenEditDrawer}
        onClose={() => {
          setIsOpenEditDrawer(false);
          setCustomerId(null);
          setCustomerDetails(null);
          customerUpdateRef.current?.formReset();
        }}
        width="50%"
        className="customerupdate_drawer"
        style={{ position: "relative", paddingBottom: 65 }}
      >
        <CustomerUpdate
          ref={customerUpdateRef}
          customerId={customerId}
          setCustomerId={setCustomerId}
          setCustomerDetails={setCustomerDetails}
          setUpdateDrawerTabKey={setUpdateDrawerTabKey}
          setUpdateButtonLoading={setUpdateButtonLoading}
          setIsOpenEditDrawer={setIsOpenEditDrawer}
          callgetCustomersApi={() => {
            setPagination({
              page: 1,
            });
            fetchCustomersData({});
          }} // pass function as prop
        />

        <div className="leadmanager_tablefiler_footer">
          <div className="leadmanager_submitlead_buttoncontainer">
            {updateButtonLoading ? (
              <button className="customerupdate_loadingsubmitbutton">
                <CommonSpinner />
              </button>
            ) : (
              <button
                className="customerupdate_submitbutton"
                // onClick={handleSubmit}
                onClick={() => {
                  if (updateDrawerTabKey === "1") {
                    customerUpdateRef.current?.handleCustomerUpdate();
                  } else {
                    customerUpdateRef.current?.handlePaymentUpdate();
                  }
                }}
              >
                {updateDrawerTabKey === "1"
                  ? "Update Candidate Details"
                  : "Update Payment Master"}
              </button>
            )}
          </div>
        </div>
      </Drawer>

      <Drawer
        title={
          drawerContentStatus == "Pre Certificate"
            ? "Generate Certificate"
            : "Update Status"
        }
        open={isStatusUpdateDrawer}
        onClose={updateStatusDrawerReset}
        width="50%"
        style={{
          position: "relative",
          paddingBottom:
            drawerContentStatus === "Finance Verify" ||
            drawerContentStatus === "Update Payment"
              ? "0px"
              : "65px",
        }}
        className="customer_statusupdate_drawer"
      >
        {isStatusUpdateDrawerLoading ? (
          <CustomerOverviewSkeleton />
        ) : (
          <>
            <CustomerOverview customerDetails={customerDetails} />

            <Divider className="customer_statusupdate_divider" />

            {drawerContentStatus === "Finance Verify" ||
            drawerContentStatus === "Update Payment" ? (
              <FinanceVerify
                ref={financeVerifyRef}
                customerDetails={customerDetails}
                drawerContentStatus={drawerContentStatus}
                callgetCustomersApi={() => {
                  updateStatusDrawerReset();
                  setPagination({
                    page: 1,
                  });
                  fetchCustomersData({});
                }}
              />
            ) : drawerContentStatus === "Student Verify" ? (
              <>
                <StudentVerify
                  ref={studentVerifyRef}
                  customer_details={customerDetails}
                  setIsStatusUpdateDrawerLoading={
                    setIsStatusUpdateDrawerLoading
                  }
                  callgetCustomersApi={() => {
                    updateStatusDrawerReset();
                    setPagination({
                      page: 1,
                    });
                    fetchCustomersData({});
                  }}
                />
              </>
            ) : drawerContentStatus === "Assign Trainer" ? (
              <AssignTrainerToCustomer
                customer_details={customerDetails}
                setIsStatusUpdateDrawerLoading={setIsStatusUpdateDrawerLoading}
                callgetCustomersApi={() => {
                  updateStatusDrawerReset();
                  setPagination({
                    page: 1,
                  });
                  fetchCustomersData({});
                }}
              />
            ) : drawerContentStatus === "Trainer Verify" ||
              drawerContentStatus === "Trainer Approval" ||
              drawerContentStatus === "Update Assigned Trainer" ? (
              <>
                <AssignAndVerifyTrainer
                  ref={assignAndVerifyTrainerRef}
                  customerDetails={customerDetails}
                  drawerContentStatus={drawerContentStatus}
                  setUpdateButtonLoading={setUpdateButtonLoading}
                  setRejectButtonLoader={setRejectButtonLoader}
                  callgetCustomersApi={() => {
                    updateStatusDrawerReset();
                    setPagination({
                      page: 1,
                    });
                    fetchCustomersData({});
                  }}
                />
              </>
            ) : drawerContentStatus === "Class Schedule" ||
              drawerContentStatus === "Class Going" ? (
              <>
                <ClassSchedule
                  ref={classScheduleRef}
                  customerDetails={customerDetails}
                  drawerContentStatus={drawerContentStatus}
                  setUpdateButtonLoading={setUpdateButtonLoading}
                  callgetCustomersApi={() => {
                    updateStatusDrawerReset();
                    setPagination({
                      page: 1,
                    });
                    fetchCustomersData({});
                  }}
                />
              </>
            ) : drawerContentStatus === "Update Reviews" ? (
              <>
                <UpdateReviews customer_details={customerDetails} />
              </>
            ) : drawerContentStatus === "Passedout Process" ? (
              <>
                <PassesOutProcess
                  customer_details={customerDetails}
                  callgetCustomersApi={() => {
                    updateStatusDrawerReset();
                    setPagination({
                      page: 1,
                    });
                    fetchCustomersData({});
                  }}
                />
              </>
            ) : drawerContentStatus === "Others" ? (
              <>
                <OthersHandling
                  ref={othersHandlingRef}
                  customerDetails={customerDetails}
                  setUpdateButtonLoading={setUpdateButtonLoading}
                  callgetCustomersApi={() => {
                    updateStatusDrawerReset();
                    setPagination({
                      page: 1,
                    });
                    fetchCustomersData({});
                  }}
                />
              </>
            ) : drawerContentStatus === "Pre Certificate" ? (
              <>
                <PreCertificate
                  ref={preCertificateRef}
                  customerDetails={customerDetails}
                  setUpdateButtonLoading={setUpdateButtonLoading}
                  callgetCustomersApi={() => {
                    updateStatusDrawerReset();
                  }}
                />
              </>
            ) : (
              ""
            )}
          </>
        )}

        {/* footer */}
        {drawerContentStatus === "Finance Verify" ||
        drawerContentStatus === "Update Payment" ||
        drawerContentStatus === "Student Verify" ||
        drawerContentStatus === "Assign Trainer" ||
        drawerContentStatus === "Class Schedule" ||
        drawerContentStatus === "Update Reviews" ||
        drawerContentStatus === "Trainer Verify" ||
        drawerContentStatus === "Trainer Approval" ||
        drawerContentStatus === "Passedout Process" ? (
          ""
        ) : (
          <div className="leadmanager_tablefiler_footer">
            <div className="leadmanager_submitlead_buttoncontainer">
              <>
                {updateButtonLoading ? (
                  <button
                    className={
                      drawerContentStatus === "Update Assigned Trainer"
                        ? "customers_drawer_update_trainer_loading_button"
                        : "users_adddrawer_loadingcreatebutton"
                    }
                  >
                    <CommonSpinner />
                  </button>
                ) : (
                  <button
                    className={
                      drawerContentStatus === "Update Assigned Trainer"
                        ? "customers_drawer_update_trainer_button"
                        : "users_adddrawer_createbutton"
                    }
                    onClick={
                      drawerContentStatus === "Update Assigned Trainer"
                        ? () =>
                            assignAndVerifyTrainerRef.current?.handleUpdateTrainer()
                        : drawerContentStatus === "Trainer Verify" ||
                            drawerContentStatus === "Trainer Approval"
                          ? () =>
                              assignAndVerifyTrainerRef.current?.openTrainerVerifyModal()
                          : drawerContentStatus === "Class Schedule"
                            ? () =>
                                classScheduleRef.current?.handleClassSchedule()
                            : drawerContentStatus === "Class Going"
                              ? () =>
                                  classScheduleRef.current?.handleUpdateClassGoing()
                              : drawerContentStatus === "Pre Certificate"
                                ? () =>
                                    preCertificateRef.current?.handleGeneratePreCert()
                                : drawerContentStatus === "Others"
                                  ? () =>
                                      othersHandlingRef.current?.handleSubmit()
                                  : handleStatusMismatch
                    }
                  >
                    {drawerContentStatus === "Update Assigned Trainer"
                      ? "Update Trainer"
                      : drawerContentStatus === "Trainer Approval"
                        ? "Approve"
                        : drawerContentStatus === "Class Going" ||
                            drawerContentStatus === "Class Schedule" ||
                            drawerContentStatus === "Others"
                          ? "Update"
                          : drawerContentStatus == "Pre Certificate"
                            ? "Generate"
                            : "Verify"}
                  </button>
                )}
              </>
            </div>
          </div>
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
                  const currentDrawerKeys = new Set(
                    drawerColumns.map((col) => col.key),
                  );
                  const updated = columns.map((col) => {
                    if (currentDrawerKeys.has(col.key)) {
                      return {
                        ...col,
                        isChecked: checked,
                      };
                    }
                    return col;
                  });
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
              <CommonDnd
                data={drawerColumns}
                setColumns={handleSetDrawerColumns}
              />
            </div>

            {/* <Divider className="customer_statusupdate_divider" />

            <div style={{ padding: "0px 12px 20px 24px" }}>
              <p className="customers_choosebranch_heading">Choose Branch</p>
              {duplicateBranchOptions.map((item) => {
                return (
                  <div className="customers_choosebranch_checkbox_container">
                    <p>{item.name}</p>
                    <Checkbox
                      className="settings_pageaccess_checkbox"
                      checked={item.checked}
                      onChange={(e) => {
                        const updateBranchData = duplicateBranchOptions.map(
                          (u) => {
                            if (u.name == item.name) {
                              return { ...u, checked: e.target.checked };
                            }
                            return u;
                          },
                        );
                        const bothFalse = updateBranchData.every(
                          (item) => item.checked === false,
                        );

                        if (bothFalse) {
                          CommonMessage("error", "Choose Atleast One Branch");
                          return;
                        }
                        setDuplicateBranchOptions(updateBranchData);
                      }}
                      value={item.checked}
                    />
                  </div>
                );
              })}
            </div> */}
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
                  page_name: "Customers",
                  column_names: columns,
                };
                // setBranchOptions(duplicateBranchOptions);
                fetchCustomersData({});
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

      {/* view certificate modal */}
      <Modal
        open={isOpenViewCertModal}
        onCancel={() => {
          setIsOpenViewCertModal(false);
          setCertificateName("");
        }}
        footer={false}
        width="64%"
        style={{ marginBottom: "20px", top: 10 }}
        className="customer_certificate_viewmodal"
        zIndex={1100}
        // centered={true}
        closeIcon={
          <span
            style={{
              color: "#ffffff", // white color
              fontSize: "18px",
              fontWeight: "bold",
            }}
          >
            <CloseOutlined />
          </span>
        }
      >
        <CommonCertificateViewer
          htmlTemplate={certHtmlContent}
          candidateName={
            certificateName
              ? certificateName
              : customerDetails && customerDetails.name
                ? customerDetails.name
                : "-"
          }
        />
      </Modal>

      {/* customer history drawer */}
      <CustomerHistory
        customerId={selectedHistoryCustomerId}
        isOpen={isOpenCustomerHistoryDrawer}
        onClose={() => {
          setIsOpenCustomerHistoryDrawer(false);
          setSelectedHistoryCustomerId(null);
        }}
      />

      {/* email template drawer */}
      <Drawer
        title="Send Email"
        open={isOpenEmailTemplateDrawer}
        onClose={() => {
          setIsOpenEmailTemplateDrawer(false);
          setCustomerDetails(null);
          setDrawerContentStatus("");
        }}
        width="50%"
        style={{ position: "relative", paddingBottom: "60px" }}
        className="customer_statusupdate_drawer"
      >
        {drawerContentStatus == "Send Email" ? (
          <CustomerEmailTemplate
            ref={emailTemplateRef}
            setUpdateButtonLoading={setUpdateButtonLoading}
            drawerContentStatus={drawerContentStatus}
            setDrawerContentStatus={setDrawerContentStatus}
            setIsOpenEmailTemplateDrawer={setIsOpenEmailTemplateDrawer}
            customerDetails={customerDetails}
          />
        ) : (
          ""
        )}
        <div className="leadmanager_tablefiler_footer">
          <div className="leadmanager_submitlead_buttoncontainer">
            {updateButtonLoading ? (
              <button className="users_adddrawer_loadingcreatebutton">
                <CommonSpinner />
              </button>
            ) : (
              <button
                className="users_adddrawer_createbutton"
                onClick={() => emailTemplateRef.current?.handleSendEmail()}
              >
                Send
              </button>
            )}
          </div>
        </div>
      </Drawer>

      {/* review screenshot modal */}
      <Modal
        title={reviewModalTitle}
        open={isOpenReviewScreenshotModal}
        onCancel={() => {
          setIsOpenReviewScreenshotModal(false);
          setReviewScreenshot("");
          setReviewModalTitle("");
          setVerifyButtonLoading(false);
          setCustomerDetails(null);
        }}
        // footer={false}
        footer={
          permissions.includes("Review Verify")
            ? [
                <div style={{ marginTop: "20px" }}>
                  {verifyButtonLoading ? (
                    <Button
                      key="create"
                      type="primary"
                      className="leads_coursemodal_loading_createbutton"
                    >
                      <CommonSpinner />
                    </Button>
                  ) : (
                    <>
                      {reviewModalTitle.includes("Google") &&
                      customerDetails?.is_google_verified == 1 ? (
                        ""
                      ) : reviewModalTitle.includes("LinkedIn") &&
                        customerDetails?.is_linkedin_verified == 1 ? (
                        ""
                      ) : (
                        <Button
                          key="create"
                          type="primary"
                          className="leads_coursemodal_createbutton"
                          onClick={handleVerifyReview}
                        >
                          Verify
                        </Button>
                      )}
                    </>
                  )}
                </div>,
              ]
            : false
        }
        width="32%"
        className="customer_paymentscreenshot_modal"
      >
        <div style={{ overflow: "hidden", maxHeight: "100vh" }}>
          <PrismaZoom>
            {reviewScreenshot ? (
              <img
                src={`data:image/png;base64,${reviewScreenshot}`}
                alt="payment screenshot"
                className="customer_paymentscreenshot_image"
              />
            ) : (
              "-"
            )}
          </PrismaZoom>
        </div>
      </Modal>

      {/* revert modal */}
      <RevertTrainerApproval
        open={isOpenRevertModal}
        onCancel={() => {
          setIsOpenRevertModal(false);
          setCustomerDetails(null);
        }}
        customerDetails={customerDetails}
        callgetCustomersApi={() => {
          setIsOpenRevertModal(false);
          setCustomerDetails(null);
          fetchCustomersData({});
        }}
      />
    </div>
  );
}
