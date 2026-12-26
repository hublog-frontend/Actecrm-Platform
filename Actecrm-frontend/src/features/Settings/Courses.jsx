import React, { useState, useEffect } from "react";
import {
  Row,
  Col,
  Flex,
  Tooltip,
  Radio,
  Button,
  Modal,
  Upload,
  Drawer,
  Tag,
  Select,
  Alert,
} from "antd";
import { CiSearch } from "react-icons/ci";
import {
  RedoOutlined,
  CheckCircleOutlined,
  MergeCellsOutlined,
  ExclamationCircleOutlined,
} from "@ant-design/icons";
import { IoIosClose } from "react-icons/io";
import { AiOutlineEdit } from "react-icons/ai";
import { RiDeleteBinLine } from "react-icons/ri";
import { IoCloudUploadOutline } from "react-icons/io5";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import { useDispatch, useSelector } from "react-redux";
import CommonTable from "../Common/CommonTable";
import CommonSpinner from "../Common/CommonSpinner";
import CommonInputField from "../Common/CommonInputField";
import {
  addressValidator,
  getCurrentandPreviousweekDate,
  selectValidator,
} from "../Common/Validation";
import {
  approveTechnology,
  createTechnology,
  deleteTechnology,
  getTechnologies,
  mergeTechnologies,
  updateBulkTechnology,
  updateTechnology,
} from "../ApiService/action";
import { storeSettingsCourseList } from "../Redux/Slice";
import * as XLSX from "xlsx";
import moment from "moment";
import ExcelLogo from "../../assets/excel_logo.png";
import { CommonMessage } from "../Common/CommonMessage";
import { IoCloseCircleOutline } from "react-icons/io5";
import CommonDeleteModal from "../Common/CommonDeleteModal";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import { insertCourse, updateCourse } from "../ApiService/MultiPartApi";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonSelectField from "../Common/CommonSelectField";
import "./styles.css";

const { Dragger } = Upload;

export default function Courses({ setCoursesCount }) {
  const dispatch = useDispatch();
  const courseData = useSelector((state) => state.settingscourselist);
  const permissions = useSelector((state) => state.userpermissions);
  const canManageCourseApproval =
    permissions.includes("Settings Page") ||
    permissions.includes("Add Permissions");

  const [activeTab, setActiveTab] = useState("approved");
  const [pendingCourses, setPendingCourses] = useState([]);
  const [approvedCount, setApprovedCount] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [approvingId, setApprovingId] = useState(null);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [approveTargetCourse, setApproveTargetCourse] = useState(null);

  const [isMergeModalOpen, setIsMergeModalOpen] = useState(false);
  const [mergeSourceCourse, setMergeSourceCourse] = useState(null);
  const [approvedCourseOptions, setApprovedCourseOptions] = useState([]);
  const [selectedTargetCourseId, setSelectedTargetCourseId] = useState(null);
  const [mergeCourseSearchLoading, setMergeCourseSearchLoading] =
    useState(false);
  const [showMergeConfirm, setShowMergeConfirm] = useState(false);
  const [mergeLoading, setMergeLoading] = useState(false);

  const [searchValue, setSearchValue] = useState("");
  const [selectedDates, setSelectedDates] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  //add course modal
  const [isOpenAddModal, setIsOpenAddModal] = useState(false);
  const [courseId, setCourseId] = useState(null);
  const [courseName, setCourseName] = useState("");
  const [courseNameError, setCourseNameError] = useState("");
  const [price, setPrice] = useState(0);
  const [priceError, setPriceError] = useState("");
  const [offerPrice, setOfferPrice] = useState(0);
  const [serverAccess, setServerAccess] = useState("");
  const [serverAmount, setServerAmount] = useState(0);

  // const [brouchures, setBrouchures] = useState("");
  // const [syllabus, setSyllabus] = useState("");
  const [brouchures, setBrouchures] = useState(null);
  const [brouchuresArray, setBrouchuresArray] = useState([]);
  const [syllabus, setSyllabus] = useState("");
  const [syllabusArray, setSyllabusArray] = useState([]);
  const [isBrouchureDeleted, setIsBrouchureDeleted] = useState(false);
  const [isSyllabusDeleted, setIsSyllabusDeleted] = useState(false);
  //delete modal
  const [isOpenDeleteModal, setIsOpenDeleteModal] = useState(false);
  //update modal
  const [isOpenUpdateModal, setIsOpenUpdateModal] = useState(false);
  const [xlsxArray, setXlsxArray] = useState([]);
  const [excelData, setExcelData] = useState([]);
  const [excelErrors, setExcelErrors] = useState([]);
  const [bulkUploadErrorModal, setBulkUploadErrorModal] = useState(false);

  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const columns = [
    {
      title: "Name",
      key: "name",
      dataIndex: "name",
      width: 200,
      render: (text) => {
        return <EllipsisTooltip text={text ? text : "-"} />;
      },
    },
    {
      title: "Total Leads",
      key: "total_leads",
      dataIndex: "total_leads",
      width: 120,
      sorter: (a, b) => (a.total_leads || 0) - (b.total_leads || 0),
      sortDirections: ["ascend", "descend"],
    },
    {
      title: "Joined Customers",
      key: "total_customer",
      dataIndex: "total_customer",
      width: 160,
      sorter: (a, b) =>
        (a.total_customer || "").localeCompare(b.total_customer || ""),
      sortDirections: ["ascend", "descend"],
    },
    {
      title: "Price",
      key: "price",
      dataIndex: "price",
      width: 120,
      render: (text) => {
        return (
          <p>{`${Number(text).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}</p>
        );
      },
    },
    {
      title: "Offer Price",
      key: "offer_price",
      dataIndex: "offer_price",
      width: 120,
      render: (text) => {
        return (
          <p>{`${Number(text).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}</p>
        );
      },
    },
    {
      title: "Server Access",
      key: "is_server",
      dataIndex: "is_server",
      width: 110,
      render: (text) => {
        return <p>{text == 1 ? "Available" : "Not Available"}</p>;
      },
    },
    {
      title: "Server Amount",
      key: "server_amount",
      dataIndex: "server_amount",
      width: 120,
      render: (text) => {
        return (
          <p>{`${Number(text).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`}</p>
        );
      },
    },
    {
      title: "Brouchures",
      key: "brouchures",
      dataIndex: "brouchures",
      width: 140,
      render: (text) => {
        if (text) {
          const baseUrl = import.meta.env.VITE_API_URL || "";
          const normalizedBaseUrl = baseUrl.endsWith("/")
            ? baseUrl
            : `${baseUrl}/`;
          const normalizedPath = text.startsWith("/") ? text.slice(1) : text;
          const fullUrl = text.startsWith("http")
            ? text
            : `${normalizedBaseUrl}${normalizedPath}`;

          return (
            <a
              href={fullUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="courses_syllabus_a_tag"
            >
              Open Brouchure
            </a>
          );
        } else {
          return <p>-</p>;
        }
      },
    },
    {
      title: "Syllabus",
      key: "syllabus",
      dataIndex: "syllabus",
      width: 140,
      render: (text) => {
        if (text) {
          const baseUrl = import.meta.env.VITE_API_URL || "";
          const normalizedBaseUrl = baseUrl.endsWith("/")
            ? baseUrl
            : `${baseUrl}/`;
          const normalizedPath = text.startsWith("/") ? text.slice(1) : text;
          const fullUrl = text.startsWith("http")
            ? text
            : `${normalizedBaseUrl}${normalizedPath}`;

          return (
            <a
              href={fullUrl}
              target="_blank"
              rel="noopener noreferrer"
              download={`Syllabus_${text.split("/").pop()}`}
              className="courses_syllabus_a_tag"
            >
              Open Syllabus
            </a>
          );
        } else {
          return <p>-</p>;
        }
      },
    },
    {
      title: "Action",
      key: "action",
      dataIndex: "action",
      fixed: "right",
      width: 120,
      render: (text, record) => {
        return (
          <div className="trainers_actionbuttonContainer">
            <AiOutlineEdit
              size={16}
              className="trainers_action_icons"
              onClick={() => handleEdit(record)}
            />

            <RiDeleteBinLine
              color="#d32f2f"
              size={16}
              className="trainers_action_icons"
              onClick={() => {
                setCourseId(record.id);
                setIsOpenDeleteModal(true);
              }}
            />
          </div>
        );
      },
    },
  ];

  useEffect(() => {
    getCourseData("", null, null, null);
  }, []);

  const handleSearch = (e) => {
    setSearchValue(e.target.value);
    setLoading(true);
    setTimeout(() => {
      getCourseData(
        e.target.value,
        selectedRegionId,
        selectedDates[0],
        selectedDates[1],
        activeTab,
      );
    }, 300);
  };

  const handlePaginationChange = ({ page, limit }) => {
    setPagination({
      page: page,
      limit: limit,
    });
  };

  const getCourseData = async (
    searchvalue,
    regionId,
    startDate,
    endDate,
    tab = activeTab,
  ) => {
    setLoading(true);
    const payload = {
      name: searchvalue,
      region_id: regionId,
      start_date: startDate,
      end_date: endDate,
      approval_status: tab === "pending" ? "Pending" : "Approved",
    };

    try {
      const response = await getTechnologies(payload);
      const rows = response?.data?.data || [];
      const nextApprovedCount = Number(response?.data?.approved_count || 0);
      const nextPendingCount = Number(response?.data?.pending_count || 0);
      setApprovedCount(nextApprovedCount);
      setPendingCount(nextPendingCount);
      setCoursesCount?.(nextApprovedCount + nextPendingCount);
      if (tab === "pending") {
        setPendingCourses(rows);
      } else {
        dispatch(storeSettingsCourseList(rows));
      }
    } catch (error) {
      if (tab === "pending") {
        setPendingCourses([]);
      } else {
        dispatch(storeSettingsCourseList([]));
      }
      console.log("response status error", error);
    } finally {
      setTimeout(() => {
        setLoading(false);
      }, 300);
    }
  };

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setPagination((prev) => ({
      ...prev,
      page: 1,
    }));
    getCourseData(
      searchValue,
      selectedRegionId,
      selectedDates[0],
      selectedDates[1],
      nextTab,
    );
  };

  const handleOpenApproveModal = (record) => {
    if (!canManageCourseApproval) {
      CommonMessage("error", "You do not have permission to approve courses");
      return;
    }
    setApproveTargetCourse(record);
    setIsApproveModalOpen(true);
  };

  const handleCloseApproveModal = () => {
    if (approvingId) return;
    setIsApproveModalOpen(false);
    setApproveTargetCourse(null);
  };

  const handleConfirmApproveCourse = async () => {
    if (!approveTargetCourse) return;
    setApprovingId(approveTargetCourse.id);
    try {
      await approveTechnology({ course_id: approveTargetCourse.id });
      CommonMessage(
        "success",
        `"${approveTargetCourse.name}" approved as a permanent course`,
      );
      setIsApproveModalOpen(false);
      setApproveTargetCourse(null);
      getCourseData(
        searchValue,
        selectedRegionId,
        selectedDates[0],
        selectedDates[1],
        activeTab,
      );
    } catch (error) {
      CommonMessage(
        "error",
        error?.response?.data?.message ||
          "Unable to approve course. Please try again.",
      );
    } finally {
      setApprovingId(null);
    }
  };

  const fetchApprovedCoursesForMerge = async (searchText = "", excludeId) => {
    setMergeCourseSearchLoading(true);
    try {
      const response = await getTechnologies({
        name: searchText,
        approval_status: "Approved",
      });
      const rows = (response?.data?.data || []).filter(
        (item) => Number(item.id) !== Number(excludeId),
      );
      setApprovedCourseOptions(rows);
    } catch (error) {
      setApprovedCourseOptions([]);
      console.log("approved course search error", error);
    } finally {
      setMergeCourseSearchLoading(false);
    }
  };

  const handleOpenMergeModal = (record) => {
    if (!canManageCourseApproval) {
      CommonMessage("error", "You do not have permission to merge courses");
      return;
    }
    setMergeSourceCourse(record);
    setSelectedTargetCourseId(null);
    setShowMergeConfirm(false);
    setIsMergeModalOpen(true);
    fetchApprovedCoursesForMerge("", record.id);
  };

  const handleCloseMergeModal = () => {
    if (mergeLoading) return;
    setIsMergeModalOpen(false);
    setMergeSourceCourse(null);
    setSelectedTargetCourseId(null);
    setShowMergeConfirm(false);
    setApprovedCourseOptions([]);
  };

  const handleConfirmMerge = async () => {
    if (!mergeSourceCourse || !selectedTargetCourseId) return;
    setMergeLoading(true);
    try {
      await mergeTechnologies({
        source_course_id: mergeSourceCourse.id,
        target_course_id: selectedTargetCourseId,
      });
      CommonMessage("success", "Course merged successfully");
      setMergeLoading(false);
      setIsMergeModalOpen(false);
      setMergeSourceCourse(null);
      setSelectedTargetCourseId(null);
      setShowMergeConfirm(false);
      setApprovedCourseOptions([]);
      getCourseData(
        searchValue,
        selectedRegionId,
        selectedDates[0],
        selectedDates[1],
        activeTab,
      );
    } catch (error) {
      setMergeLoading(false);
      CommonMessage(
        "error",
        error?.response?.data?.message ||
          "Unable to merge courses. Please try again.",
      );
    }
  };

  const pendingColumns = [
    {
      title: "Course Name",
      key: "name",
      dataIndex: "name",
      width: 240,
      render: (text) => <EllipsisTooltip text={text} />,
    },
    {
      title: "Linked Records",
      key: "linked_records",
      width: 280,
      render: (_, record) => {
        const leads = Number(record.total_leads || 0);
        const customers = Number(record.total_customer || 0);
        const trainers = Number(record.total_trainer || 0);
        return (
          <div className="courses_counts_cell">
            <span
              className={`courses_count_badge ${
                leads > 0
                  ? "courses_count_badge--leads"
                  : "courses_count_badge--zero"
              }`}
            >
              <span>Leads</span>
              <strong>{leads}</strong>
            </span>
            <span
              className={`courses_count_badge ${
                customers > 0
                  ? "courses_count_badge--customers"
                  : "courses_count_badge--zero"
              }`}
            >
              <span>Customers</span>
              <strong>{customers}</strong>
            </span>
            <span
              className={`courses_count_badge ${
                trainers > 0
                  ? "courses_count_badge--trainers"
                  : "courses_count_badge--zero"
              }`}
            >
              <span>Trainers</span>
              <strong>{trainers}</strong>
            </span>
          </div>
        );
      },
    },
    {
      title: "Created By",
      key: "created_by_name",
      dataIndex: "created_by_name",
      width: 170,
      render: (text, record) => (
        <EllipsisTooltip text={text || record.created_by || "-"} />
      ),
    },
    {
      title: "Created Date",
      key: "created_date",
      dataIndex: "created_date",
      width: 170,
      render: (text) => (
        <p>{text ? moment(text).format("DD/MM/YYYY hh:mm A") : "-"}</p>
      ),
    },
    {
      title: "Approval Status",
      key: "approval_status",
      dataIndex: "approval_status",
      width: 140,
      render: (text) => (
        <span className="courses_pending_status_pill">
          <span className="courses_pending_status_dot" />
          {text || "Pending"}
        </span>
      ),
    },
    {
      title: "Action",
      key: "action",
      fixed: "right",
      width: 200,
      render: (_, record) =>
        canManageCourseApproval ? (
          <div className="courses_action_group">
            <button
              type="button"
              className="courses_approve_btn"
              onClick={() => handleOpenApproveModal(record)}
            >
              <CheckCircleOutlined />
              <span>Approve</span>
            </button>
            <button
              type="button"
              className="courses_merge_btn"
              onClick={() => handleOpenMergeModal(record)}
            >
              <MergeCellsOutlined />
              <span>Merge</span>
            </button>
          </div>
        ) : (
          <p>-</p>
        ),
    },
  ];

  const handleBrouchures = ({ file }) => {
    console.log("fileeeeee", file);

    const isPdf = file.type === "application/pdf";
    const isLt5MB = file.size / 1024 / 1024 <= 5; // size in MB

    if (file.status === "removed") {
      setIsBrouchureDeleted(true);
      setBrouchures(null);
      setBrouchuresArray([]);
      return;
    }

    if (file.status === "uploading") {
      return;
    }

    // If it's an existing file from server (has url)
    if (file.url) {
      setBrouchures(file);
      setBrouchuresArray([file]);
      return;
    }

    if (!isPdf) {
      setBrouchures(null);
      setBrouchuresArray([]);
      CommonMessage("error", "Only PDF files are accepted");
      return;
    }

    if (!isLt5MB) {
      setBrouchures(null);
      setBrouchuresArray([]);
      CommonMessage("error", "File must be smaller than 5MB");
      return;
    }

    // ✅ If valid
    setBrouchures(file);
    setBrouchuresArray([file]);
    CommonMessage("success", "Uploaded successfully");
  };

  const handleSyllabus = ({ file }) => {
    console.log("fileeeeee", file);

    const isPdf = file.type === "application/pdf";
    const isLt5MB = file.size / 1024 / 1024 <= 5; // size in MB

    if (file.status === "removed") {
      setIsSyllabusDeleted(true);
      setSyllabus(null);
      setSyllabusArray([]);
      return;
    }

    if (file.status === "uploading") {
      return;
    }

    // If it's an existing file from server (has url)
    if (file.url) {
      setSyllabus(file);
      setSyllabusArray([file]);
      return;
    }

    if (!isPdf) {
      setSyllabus(null);
      setSyllabusArray([]);
      CommonMessage("error", "Only PDF files are accepted");
      return;
    }

    if (!isLt5MB) {
      setSyllabus(null);
      setSyllabusArray([]);
      CommonMessage("error", "File must be smaller than 5MB");
      return;
    }

    // ✅ If valid
    setSyllabus(file);
    setSyllabusArray([file]);
    CommonMessage("success", "Uploaded successfully");
  };

  const handleSubmit = async () => {
    const nameValidate = addressValidator(courseName);
    const priceValidate = selectValidator(price);

    setCourseNameError(nameValidate);
    setPriceError(priceValidate);

    if (nameValidate || priceValidate) return;

    const formData = new FormData();

    if (courseId) {
      formData.append("course_id", courseId);
    }

    formData.append("course_name", courseName);
    formData.append("price", price);
    formData.append("offer_price", offerPrice); // ✅ FIXED NAME
    formData.append("is_server", serverAccess == 1 ? 1 : 2);
    formData.append(
      "server_amount",
      serverAccess == 1 && serverAmount ? serverAmount : 0,
    );
    // ✅ ONLY send if real File object
    if (brouchures instanceof File) {
      formData.append("brouchures", brouchures);
    }

    // 🔥 Send delete flag
    if (isBrouchureDeleted) {
      formData.append("remove_brouchures", "true");
    }

    if (syllabus instanceof File) {
      formData.append("syllabus", syllabus);
    }

    if (isSyllabusDeleted) {
      formData.append("remove_syllabus", "true");
    }
    // Debug
    for (let [key, value] of formData.entries()) {
      console.log(key, value);
    }

    setButtonLoading(true);

    try {
      if (courseId) {
        await updateCourse(formData);
        CommonMessage("success", "Course Updated");
      } else {
        await insertCourse(formData);
        CommonMessage("success", "Course Created");
      }

      setTimeout(() => {
        setButtonLoading(false);
        formReset();
        getCourseData(
          searchValue,
          selectedRegionId,
          selectedDates[0],
          selectedDates[1],
        );
      }, 300);
    } catch (error) {
      setButtonLoading(false);
      CommonMessage(
        "error",
        error?.response?.data?.error || "Something went wrong. Try again later",
      );
    }
  };

  const handleEdit = (item) => {
    setCourseId(item.id);
    setCourseName(item.name);
    setPrice(item.price);
    setOfferPrice(item.offer_price);
    setServerAccess(item?.is_server === 1 ? 1 : 2);
    setServerAmount(item?.server_amount);
    if (item.brouchures) {
      const brouchureObj = {
        uid: "-1",
        name: item.brouchures.split("/").pop(),
        status: "done",
        url: `${import.meta.env.VITE_API_URL}${item.brouchures}`,
        path: item.brouchures,
      };
      setBrouchures(brouchureObj);
      setBrouchuresArray([brouchureObj]);
    } else {
      setBrouchures(null);
      setBrouchuresArray([]);
    }
    if (item.syllabus) {
      const syllabusObj = {
        uid: "-2",
        name: item.syllabus.split("/").pop(),
        status: "done",
        url: `${import.meta.env.VITE_API_URL}${item.syllabus}`,
        path: item.syllabus,
      };
      setSyllabus(syllabusObj);
      setSyllabusArray([syllabusObj]);
    } else {
      setSyllabus(null);
      setSyllabusArray([]);
    }
    setIsOpenAddModal(true);
  };

  const handleDelete = async () => {
    setButtonLoading(true);
    try {
      await deleteTechnology(courseId);
      CommonMessage("success", "Course Deleted");
      setTimeout(() => {
        setButtonLoading(false);
        formReset();
        getCourseData(
          searchValue,
          selectedRegionId,
          selectedDates[0],
          selectedDates[1],
        );
      }, 300);
    } catch (error) {
      setButtonLoading(false);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }
  };

  //---------excel sheet handling-----------------
  const handleXlsx = ({ file }) => {
    console.log("fileee", file);
    const allowedTypes = [
      "application/vnd.ms-excel", // .xls
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", // .xlsx
      "text/csv", // .csv
    ];

    const isValidExcel =
      allowedTypes.includes(file.type) || /\.(xls|xlsx|csv)$/i.test(file.name);

    if (file.status === "uploading" || file.status === "removed") {
      setXlsxArray([]);
      return;
    }

    if (isValidExcel) {
      CommonMessage("success", "File uploaded");
      const reader = new FileReader();

      reader.onload = (evt) => {
        const arrayBuffer = evt.target.result;
        const workbook = XLSX.read(arrayBuffer, { type: "array" });

        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];

        const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        const data = rawData.filter(
          (row) =>
            Array.isArray(row) &&
            row.some(
              (cell) =>
                cell !== undefined &&
                cell !== null &&
                cell !== "" &&
                cell !== " ",
            ),
        );
        console.log("shetttt", data);
        setExcelData(data);
      };
      reader.readAsArrayBuffer(file);
      setXlsxArray([file]);
    } else {
      setXlsxArray([]);
      setExcelData([]);
      CommonMessage("error", "Only .xls, .xlsx, or .csv files are accepted");
    }
  };

  const downloadCSV = () => {
    const datasss = [
      {
        id: 1,
        name: "Fullstack Development",
        price: "45000.00",
        offer_price: "0.00",
      },
      { id: 2, name: "Software Testing", price: null, offer_price: null },
      { id: 3, name: "Data Science", price: null, offer_price: null },
      { id: 4, name: "Data Analytics", price: null, offer_price: null },
      { id: 5, name: "Cloud Computing", price: null, offer_price: null },
      { id: 6, name: "UI-UX", price: null, offer_price: null },
    ];

    // Step 1: Convert objects to rows
    const rows = courseData.map((item) => [
      item.id || "",
      item.name || "",
      item.price || "",
      item.offer_price || "",
      item.brouchures || "",
      item.syllabus || "",
    ]);

    // Step 2: Add header row
    const data = [
      ["Id", "Name", "Price", "Offer Price", "Brouchures", "Syllabus"],
      ...rows,
    ];

    // Step 3: Create worksheet
    const worksheet = XLSX.utils.aoa_to_sheet(data);

    // Step 4: Make header bold
    ["A1", "B1", "C1"].forEach((cell) => {
      if (worksheet[cell]) {
        worksheet[cell].s = {
          font: { bold: true },
        };
      }
    });

    // Step 5: Create workbook
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");

    // Step 6: Download file
    XLSX.writeFile(workbook, "Courses.xlsx", {
      bookType: "xlsx",
      cellStyles: true,
    });
  };

  const handleBulkUploadSubmit = async () => {
    if (!excelData || excelData.length <= 1) {
      CommonMessage("error", "Please upload .xls or .xlsx or .csv");
      return;
    }

    const header = excelData[0];
    const rows = excelData.slice(1);
    let error = [];

    const idIndex = header.indexOf("Id");
    const nameIndex = header.indexOf("Name");
    const priceIndex = header.indexOf("Price");
    const offerPriceIndex = header.indexOf("Offer Price");
    const brochuresIndex = header.indexOf("Brouchures");
    const syllabusIndex = header.indexOf("Syllabus");

    // ✅ Header validation
    if (idIndex === -1) error.push({ error: "Id column is required", row: 1 });
    if (nameIndex === -1)
      error.push({ error: "Name column is required", row: 1 });
    if (priceIndex === -1)
      error.push({ error: "Price column is required", row: 1 });
    if (offerPriceIndex === -1)
      error.push({ error: "Offer Price column is required", row: 1 });
    if (brochuresIndex === -1)
      error.push({ error: "Brouchures column is required", row: 1 });
    if (syllabusIndex === -1)
      error.push({ error: "Syllabus column is required", row: 1 });

    console.log("errosss", error);

    // stop if header error
    if (error.length) {
      setExcelErrors(error);
      setBulkUploadErrorModal(true);
      return;
    }

    // ✅ Row validation
    // ✅ Row validation
    rows.forEach((row, rowIndex) => {
      const rowNum = rowIndex + 2;

      const Id = row[idIndex];
      const name = row[nameIndex];
      const price = row[priceIndex];
      const offerPrice = row[offerPriceIndex];

      if (Id !== undefined && Id !== null && Id !== "" && isNaN(Number(Id))) {
        error.push({ error: "Id must be numeric", row: rowNum });
      }

      // Name required
      if (!name || String(name).trim() === "") {
        error.push({ error: "Name is required", row: rowNum });
      }

      // ✅ Price optional — but must be number if present
      if (
        price !== undefined &&
        price !== null &&
        price !== "" &&
        isNaN(Number(price))
      ) {
        error.push({ error: "Price must be numeric", row: rowNum });
      }

      // ✅ Offer Price optional — but must be number if present
      if (
        offerPrice !== undefined &&
        offerPrice !== null &&
        offerPrice !== "" &&
        isNaN(Number(offerPrice))
      ) {
        error.push({ error: "Offer Price must be numeric", row: rowNum });
      }
    });

    console.log("errosss", error);

    setExcelErrors(error);

    if (error.length) {
      setBulkUploadErrorModal(true);
      return;
    }

    // ✅ Convert payload
    const payload = convertAsPayloadType(excelData);
    console.log("payloaddd", payload);

    setButtonLoading(true);
    try {
      await updateBulkTechnology(payload);
      setTimeout(() => {
        CommonMessage("success", "Updated Successfully");
        setButtonLoading(false);
        setIsOpenUpdateModal(false);
        formReset();
        getCourseData(
          searchValue,
          selectedRegionId,
          selectedDates[0],
          selectedDates[1],
        );
      }, 300);
    } catch (err) {
      setButtonLoading(false);
      console.log("bulk search error", err);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }

    setLoading(false);
  };

  const convertAsPayloadType = (excelData) => {
    const header = excelData[0];

    const idIndex = header.indexOf("Id");
    const nameIndex = header.indexOf("Name");
    const priceIndex = header.indexOf("Price");
    const offerPriceIndex = header.indexOf("Offer Price");
    const brochuresIndex = header.indexOf("Brouchures");
    const syllabusIndex = header.indexOf("Syllabus");

    const rows = excelData.slice(1);

    const courses = rows.map((row) => ({
      course_id: row[idIndex] || "",
      course_name: row[nameIndex] || "",
      price:
        row[priceIndex] !== "" && !isNaN(row[priceIndex])
          ? Number(row[priceIndex])
          : null,
      offer_price:
        row[offerPriceIndex] !== "" && !isNaN(row[offerPriceIndex])
          ? Number(row[offerPriceIndex])
          : null,
      brouchures: row[brochuresIndex] || "",
      syllabus: row[syllabusIndex] || "",
    }));

    return { courses };
  };

  const formReset = () => {
    setIsOpenAddModal(false);
    setButtonLoading(false);
    setIsOpenDeleteModal(false);
    setCourseId(null);
    setCourseName("");
    setCourseNameError("");
    setPrice(0);
    setPriceError("");
    setOfferPrice(0);
    setServerAccess("");
    setServerAmount(0);
    setBrouchures("");
    setSyllabus("");
    setBrouchuresArray([]);
    setSyllabusArray([]);
    setIsBrouchureDeleted(false);
    setIsSyllabusDeleted(false);
    setIsOpenUpdateModal(false);
    setXlsxArray([]);
    setExcelData([]);
  };

  return (
    <div>
      <Row>
        <Col xs={24} sm={24} md={24} lg={12}>
          <Row gutter={16}>
            <Col span={12}>
              <div className="overallduecustomers_filterContainer">
                <CommonOutlinedInput
                  label={"Search By Name"}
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
                          getCourseData(null, null, null, null, activeTab);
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
          </Row>
        </Col>

        <Col
          xs={24}
          sm={24}
          md={24}
          lg={12}
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <button
            className="leadmanager_addleadbutton"
            onClick={() => {
              setIsOpenAddModal(true);
            }}
          >
            Add Course
          </button>

          <Tooltip placement="top" title="Refresh">
            <Button
              className="leadmanager_refresh_button"
              onClick={() => {
                setSearchValue("");
                getCourseData("", null, null, null, activeTab);
              }}
            >
              <RedoOutlined className="refresh_icon" spin={loading} />
            </Button>
          </Tooltip>

          {/* <button
            className="leadmanager_addleadbutton"
            onClick={() => {
              setIsOpenUpdateModal(true);
            }}
          >
            Update Course
          </button> */}
        </Col>
      </Row>

      <div className="courses_buckets_row">
        <button
          type="button"
          className={`courses_bucket_button ${
            activeTab === "approved"
              ? "courses_active_approved_bucket"
              : "courses_approved_bucket"
          }`}
          onClick={() => handleTabChange("approved")}
        >
          {`Approved Courses ( ${approvedCount} )`}
        </button>
        <button
          type="button"
          className={`courses_bucket_button ${
            activeTab === "pending"
              ? "courses_active_pending_bucket"
              : "courses_pending_bucket"
          }`}
          onClick={() => handleTabChange("pending")}
        >
          {`Pending Approval ( ${pendingCount} )`}
        </button>
      </div>

      <div style={{ marginTop: "14px" }}>
        <CommonTable
          scroll={{ x: 1000 }}
          columns={activeTab === "pending" ? pendingColumns : columns}
          dataSource={activeTab === "pending" ? pendingCourses : courseData}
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
        title={courseId ? "Update Course" : "Add Course"}
        open={isOpenAddModal}
        onClose={formReset}
        width="50%"
        style={{
          position: "relative",
          paddingBottom: "65px",
        }}
        className="customer_statusupdate_drawer"
      >
        <div className="customer_statusupdate_adddetailsContainer">
          <Row gutter={16} style={{ marginTop: "20px" }}>
            <Col span={8}>
              <CommonInputField
                label="Course Name"
                required={true}
                onChange={(e) => {
                  setCourseName(e.target.value);
                  setCourseNameError(addressValidator(e.target.value));
                }}
                value={courseName}
                error={courseNameError}
              />
            </Col>
            <Col span={8}>
              <CommonInputField
                label="Price"
                required={true}
                onChange={(e) => {
                  setPrice(e.target.value);
                  setPriceError(selectValidator(e.target.value));
                }}
                value={price}
                error={priceError}
                type="number"
              />
            </Col>

            <Col span={8}>
              <CommonInputField
                label="Offer Price"
                required={false}
                onChange={(e) => {
                  setOfferPrice(e.target.value);
                }}
                value={offerPrice}
                error=""
              />
            </Col>
          </Row>

          <Row gutter={16} style={{ marginTop: "20px" }}>
            <Col span={8}>
              <CommonSelectField
                label={"Server Access"}
                options={[
                  { id: 1, name: "Available" },
                  { id: 2, name: "Not Available" },
                ]}
                onChange={(e) => {
                  setServerAccess(e.target.value);
                  if (e.target.value == 2) {
                    setServerAmount(0);
                  }
                }}
                value={serverAccess}
                error={""}
              />
            </Col>
            <Col span={8}>
              <CommonInputField
                label="Server Amount"
                required={false}
                onChange={(e) => {
                  setServerAmount(e.target.value);
                }}
                value={serverAmount}
                error=""
              />
            </Col>
          </Row>
          <div style={{ marginTop: "20px" }}>
            {/* <CommonInputField
              label="Brouchures Link"
              required={false}
              onChange={(e) => {
                setBrouchures(e.target.value);
              }}
              value={brouchures}
              error={""}
            /> */}
            <p className="courses_adddrawer_dragger_label">Brouchures</p>
            <Dragger
              className="courses_adddrawer_upload_dragger"
              multiple={false}
              beforeUpload={(file) => {
                console.log(file);
                return false; // Prevent auto-upload
              }}
              accept=".pdf"
              maxCount={1}
              onChange={handleBrouchures}
              fileList={brouchuresArray}
            >
              <IoCloudUploadOutline
                size={40}
                className="courses_adddrawer_dragger_icon"
              />
              <p className="ant-upload-text">
                Click or drag brouchures to this area to upload
              </p>
              <p className="ant-upload-hint">
                Strictly prohibited from uploading company data or other banned
                files.
              </p>
            </Dragger>
          </div>

          <div style={{ marginTop: "20px", marginBottom: "40px" }}>
            <p className="courses_adddrawer_dragger_label">Syllabus</p>
            <Dragger
              className="courses_adddrawer_upload_dragger"
              multiple={false}
              beforeUpload={(file) => {
                console.log(file);
                return false; // Prevent auto-upload
              }}
              accept=".pdf"
              maxCount={1}
              onChange={handleSyllabus}
              fileList={syllabusArray}
            >
              <IoCloudUploadOutline
                size={40}
                className="courses_adddrawer_dragger_icon"
              />
              <p className="ant-upload-text">
                Click or drag syllabus to this area to upload
              </p>
              <p className="ant-upload-hint">
                Strictly prohibited from uploading company data or other banned
                files.
              </p>
            </Dragger>
          </div>

          <div className="leadmanager_tablefiler_footer">
            <div className="leadmanager_submitlead_buttoncontainer">
              {buttonLoading ? (
                <button className="users_adddrawer_loadingcreatebutton">
                  <CommonSpinner />
                </button>
              ) : (
                <button
                  className="users_adddrawer_createbutton"
                  onClick={handleSubmit}
                >
                  {courseId ? "Update" : "Submit"}
                </button>
              )}
            </div>
          </div>
        </div>
      </Drawer>

      {/* delete Modal */}
      <CommonDeleteModal
        open={isOpenDeleteModal}
        onCancel={formReset}
        content="Are you sure want to delete the course?"
        loading={buttonLoading}
        onClick={handleDelete}
      />

      {/* bulk upload modal */}
      <Modal
        title="Update Course"
        open={isOpenUpdateModal}
        onCancel={formReset}
        footer={[
          <div className="bulksearch_bulkmodal_footerContainer">
            <Button
              className="bulksearch_bulkmodal_footercancel_button"
              onClick={formReset}
            >
              Cancel
            </Button>
            {buttonLoading ? (
              <Button
                className="courses_bulkmodal_footer_updatecourses_button"
                style={{ opacity: "0.7", cursor: "default" }}
              >
                <CommonSpinner />
              </Button>
            ) : (
              <Button
                className="courses_bulkmodal_footer_updatecourses_button"
                onClick={handleBulkUploadSubmit}
              >
                Update Course
              </Button>
            )}
          </div>,
        ]}
      >
        <div
          className="bulksearch_bulkupload_templateContainer"
          style={{ marginTop: "16px", marginBottom: "20px" }}
        >
          <img src={ExcelLogo} style={{ width: "30px" }} />
          <p className="bulksearch_templateheading">Course Sheet</p>
          <p className="bulksearch_templatetext">
            you can download the existing course file.
          </p>
          <button
            className="bulksearch_templatedownload_button"
            onClick={downloadCSV}
          >
            Download
          </button>
        </div>

        <Dragger
          multiple={false}
          className="bulksearch_bulkmodal_upload"
          beforeUpload={(file) => {
            console.log(file);
            return false; // Prevent auto-upload
          }}
          maxCount={1}
          onChange={handleXlsx}
          fileList={xlsxArray}
        >
          <img src={ExcelLogo} className="bulksearch_excelicon" />
          <p className="bulksearch_bulkmodal_dragtext">
            Drag&Drop file here or{" "}
            <span className="bulksearch_bulkmodal_choosefile">Choose file</span>
          </p>
        </Dragger>
        <div className="bulksearch_excelsupportContainer">
          <p>Supported format: XLS,XLSX,CSV</p>
          <p>Maximum size: 25MB</p>
        </div>
      </Modal>

      {/* error modal */}
      <Modal
        open={bulkUploadErrorModal}
        onCancel={() => {
          setBulkUploadErrorModal(false);
        }}
        footer={false}
        title="Error"
        zIndex={1000}
      >
        {excelErrors.map((item, index) => {
          return (
            <React.Fragment key={index}>
              <div className="bulksearch_bulkerrorContainer">
                <IoCloseCircleOutline size={18} color="red" />
                <p style={{ fontSize: "13px" }}>
                  {item.error}{" "}
                  <span
                    style={{ color: "#0056b3", fontWeight: 600 }}
                  >{`[row: ${item.row}]`}</span>
                </p>
              </div>
            </React.Fragment>
          );
        })}
      </Modal>
      {/* approve course confirmation modal */}
      <Modal
        open={isApproveModalOpen}
        onCancel={handleCloseApproveModal}
        title="Confirm Course Approval"
        width={460}
        zIndex={1000}
        footer={[
          <Button
            key="cancel"
            onClick={handleCloseApproveModal}
            disabled={Boolean(approvingId)}
          >
            Cancel
          </Button>,
          <Button
            key="confirm"
            type="primary"
            className="courses_modal_approve_btn"
            icon={<CheckCircleOutlined />}
            loading={Boolean(approvingId)}
            onClick={handleConfirmApproveCourse}
          >
            Confirm Approve
          </Button>,
        ]}
      >
        {approveTargetCourse && (
          <div className="courses_review_modal_body">
            <div className="courses_review_info_card courses_review_info_card--approved">
              <div className="courses_review_info_label courses_review_info_label--approved">
                COURSE TO APPROVE
              </div>
              <div className="courses_review_info_title">
                {approveTargetCourse.name}{" "}
                <span className="courses_review_info_id">
                  (ID: {approveTargetCourse.id})
                </span>
              </div>
            </div>
            <p className="courses_review_confirm_text">
              Are you sure you want to approve{" "}
              <strong>{approveTargetCourse.name}</strong> as a permanent
              approved course?
            </p>
          </div>
        )}
      </Modal>

      {/* merge course modal */}
      <Modal
        open={isMergeModalOpen}
        onCancel={handleCloseMergeModal}
        title={
          showMergeConfirm
            ? "Confirm Course Merge"
            : "Merge with Existing Course"
        }
        width={540}
        zIndex={1000}
        footer={[
          <Button
            key="cancel"
            onClick={
              showMergeConfirm
                ? () => setShowMergeConfirm(false)
                : handleCloseMergeModal
            }
            disabled={mergeLoading}
          >
            {showMergeConfirm ? "Back" : "Cancel"}
          </Button>,
          !showMergeConfirm ? (
            <Button
              key="next"
              type="primary"
              className="courses_merge_next_btn"
              disabled={!selectedTargetCourseId}
              onClick={() => setShowMergeConfirm(true)}
            >
              Merge Course
            </Button>
          ) : (
            <Button
              key="confirm"
              type="primary"
              danger
              loading={mergeLoading}
              onClick={handleConfirmMerge}
            >
              Confirm Merge & Delete Duplicate
            </Button>
          ),
        ]}
      >
        {mergeSourceCourse && (
          <div className="courses_review_modal_body">
            <div className="courses_review_info_card courses_review_info_card--pending">
              <div className="courses_review_info_label courses_review_info_label--pending">
                NEWLY CREATED (PENDING) COURSE
              </div>
              <div className="courses_review_info_title">
                {mergeSourceCourse.name}{" "}
                <span className="courses_review_info_id">
                  (ID: {mergeSourceCourse.id})
                </span>
              </div>
            </div>

            {!showMergeConfirm ? (
              <div style={{ marginTop: "4px", marginBottom: "12px" }}>
                <CommonSelectField
                  label="Existing Approved Course"
                  required={true}
                  height="34px"
                  labelFontSize="11px"
                  fontSize={"12px"}
                  value={selectedTargetCourseId}
                  options={approvedCourseOptions.map((c) => ({
                    id: c.id,
                    name: `${c.name} (ID: ${c.id})`,
                  }))}
                  filterOptions={(x) => x}
                  loading={mergeCourseSearchLoading}
                  onInputChange={(event, newInputValue, reason) => {
                    if (reason === "input") {
                      fetchApprovedCoursesForMerge(
                        newInputValue,
                        mergeSourceCourse.id,
                      );
                    } else if (reason === "clear") {
                      fetchApprovedCoursesForMerge("", mergeSourceCourse.id);
                    }
                  }}
                  onChange={(e) =>
                    setSelectedTargetCourseId(e.target.value || null)
                  }
                  noOptionsText={
                    mergeCourseSearchLoading
                      ? "Searching..."
                      : "No matching approved courses found"
                  }
                  disableClearable={false}
                />
              </div>
            ) : (
              <>
                <div className="courses_review_info_card courses_review_info_card--approved">
                  <div className="courses_review_info_label courses_review_info_label--approved">
                    EXISTING APPROVED COURSE (WILL BE KEPT)
                  </div>
                  <div className="courses_review_info_title">
                    {
                      approvedCourseOptions.find(
                        (c) => c.id === selectedTargetCourseId,
                      )?.name
                    }{" "}
                    <span className="courses_review_info_id">
                      (ID: {selectedTargetCourseId})
                    </span>
                  </div>
                </div>

                <Alert
                  type="warning"
                  showIcon
                  icon={<ExclamationCircleOutlined />}
                  message="Confirm Duplicate Course Merge"
                  description={
                    <span>
                      All associated leads and records referencing{" "}
                      <strong>{mergeSourceCourse.name}</strong> will be
                      reassigned to{" "}
                      <strong>
                        {
                          approvedCourseOptions.find(
                            (c) => c.id === selectedTargetCourseId,
                          )?.name
                        }
                      </strong>
                      , and the duplicate course{" "}
                      <strong>{mergeSourceCourse.name}</strong> will be
                      permanently deleted.
                    </span>
                  }
                />
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
