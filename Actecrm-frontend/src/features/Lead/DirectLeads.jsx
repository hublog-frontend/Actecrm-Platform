import React, { useEffect, useRef, useState } from "react";
import {
  Button,
  Col,
  Grid,
  Input,
  Modal,
  Popover,
  Row,
  Skeleton,
  Tooltip,
} from "antd";
import { CiSearch } from "react-icons/ci";
import { IoIosClose } from "react-icons/io";
import {
  FiCalendar,
  FiCheck,
  FiCheckCircle,
  FiClock,
  FiCopy,
  FiLink,
  FiMessageSquare,
  FiPhoneCall,
  FiUser,
} from "react-icons/fi";
import { AiOutlineEdit } from "react-icons/ai";
import { GiCardPickup } from "react-icons/gi";
import { HiOutlineBuildingOffice2 } from "react-icons/hi2";
import { InputAdornment } from "@mui/material";
import moment from "moment";
import { useDispatch, useSelector } from "react-redux";
import { storeLeadFilterValues } from "../Redux/Slice";
import CommonTable from "../Common/CommonTable";
import RegionBranchSummaryCard from "../Common/RegionBranchSummaryCard";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import CommonSelectField from "../Common/CommonSelectField";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import CandidateNumberWithWhatsApp from "../Common/CandidateNumberWithWhatsApp";
import { CommonMessage } from "../Common/CommonMessage";
import { formatToBackendIST, selectValidator } from "../Common/Validation";
import {
  assignDirectLead,
  getAllBranches,
  getDirectLeads,
  updateDirectLeadCounselling,
} from "../ApiService/action";
import "./styles.css";

export default function DirectLeads({
  refreshToggle,
  onPickLead,
  setDirectLeadCount,
}) {
  const dispatch = useDispatch();
  const permissions = useSelector((state) => state.userpermissions);
  const filterValuesFromRedux = useSelector((state) => state.leadfiltervalues);
  const screens = Grid.useBreakpoint();
  const isLargeScreen = Boolean(screens.lg);

  const [selectedDates, setSelectedDates] = useState(() => {
    if (filterValuesFromRedux?.start_date && filterValuesFromRedux?.end_date) {
      return [filterValuesFromRedux.start_date, filterValuesFromRedux.end_date];
    }
    const today = moment().format("YYYY-MM-DD");
    return [today, today];
  });
  const [searchValue, setSearchValue] = useState("");
  const [regionId, setRegionId] = useState(null);
  const [branchId, setBranchId] = useState(null);
  const [regionAndBranchWiseCounts, setRegionAndBranchWiseCounts] = useState(
    [],
  );

  const [branchOptions, setBranchOptions] = useState([]);
  const [leadData, setLeadData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pickLoadingRow, setPickLoadingRow] = useState(null);
  const [counsellingModalLead, setCounsellingModalLead] = useState(null);
  const [counsellingText, setCounsellingText] = useState("");
  const [counsellingError, setCounsellingError] = useState("");
  const [counsellingSaving, setCounsellingSaving] = useState(false);
  const [copyBranchId, setCopyBranchId] = useState(null);
  const [copyBranchError, setCopyBranchError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const copyTimeoutRef = useRef(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const searchTimeoutRef = useRef(null);
  const filtersRef = useRef({
    selectedDates,
    searchValue,
    regionId,
    branchId,
    pagination,
  });

  useEffect(() => {
    filtersRef.current = {
      selectedDates,
      searchValue,
      regionId,
      branchId,
      pagination,
    };
  }, [selectedDates, searchValue, regionId, branchId, pagination]);

  useEffect(() => {
    loadBranchOptions();
  }, []);

  useEffect(() => {
    fetchDirectLeadsData({ pageNumber: 1 });
  }, [refreshToggle]);

  useEffect(() => {
    const reduxStart = filterValuesFromRedux?.start_date;
    const reduxEnd = filterValuesFromRedux?.end_date;
    if (
      reduxStart &&
      reduxEnd &&
      (reduxStart !== filtersRef.current.selectedDates?.[0] ||
        reduxEnd !== filtersRef.current.selectedDates?.[1])
    ) {
      const nextDates = [reduxStart, reduxEnd];
      setSelectedDates(nextDates);
      filtersRef.current = {
        ...filtersRef.current,
        selectedDates: nextDates,
        pagination: { ...filtersRef.current.pagination, page: 1 },
      };
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchDirectLeadsData({
        startDate: reduxStart,
        endDate: reduxEnd,
        pageNumber: 1,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterValuesFromRedux?.start_date, filterValuesFromRedux?.end_date]);

  useEffect(() => {
    const handleRefresh = () => {
      fetchDirectLeadsData();
    };
    window.addEventListener("refreshDirectLeads", handleRefresh);
    return () => {
      window.removeEventListener("refreshDirectLeads", handleRefresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadBranchOptions = async () => {
    try {
      const branchRes = await getAllBranches();
      const branches = branchRes?.data?.result || branchRes?.data?.data || [];
      const normalizeBranchName = (val = "") =>
        String(val).trim().toLowerCase().replace(/\s+/g, "");
      const excludedBranches = new Set(["hebbal", "virtual"]);
      const branchOrderMap = {
        velachery: 1,
        annanagar: 2,
        omr: 3,
        tambaram: 4,
        thambaram: 4,
        porur: 5,
        electroniccity: 6,
        btmlayout: 7,
        marathahalli: 8,
        rajajinagar: 9,
        kalyannagar: 10,
      };
      const orderedBranches = branches
        .filter((br) => !excludedBranches.has(normalizeBranchName(br.name)))
        .sort((a, b) => {
          const idxA = branchOrderMap[normalizeBranchName(a.name)] ?? 999;
          const idxB = branchOrderMap[normalizeBranchName(b.name)] ?? 999;
          return idxA - idxB;
        });
      setBranchOptions(orderedBranches);
    } catch (err) {
      console.error("Error loading branch options:", err);
    }
  };

  const fetchDirectLeadsData = async (overrides = {}) => {
    const current = filtersRef.current;
    const start =
      "startDate" in overrides
        ? overrides.startDate
        : current.selectedDates?.[0];
    const end =
      "endDate" in overrides ? overrides.endDate : current.selectedDates?.[1];
    const search =
      "search" in overrides ? overrides.search : current.searchValue;
    const region =
      "regionId" in overrides ? overrides.regionId : current.regionId;
    const branch =
      "branchId" in overrides ? overrides.branchId : current.branchId;
    const page =
      "pageNumber" in overrides
        ? overrides.pageNumber
        : current.pagination.page;
    const limit =
      "limit" in overrides ? overrides.limit : current.pagination.limit;

    setLoading(true);
    try {
      const payload = {
        ...(start && end ? { start_date: start, end_date: end } : {}),
        ...(search && search.trim() ? { search: search.trim() } : {}),
        ...(region ? { region_id: region } : {}),
        ...(branch ? { branch_id: branch } : {}),
        page,
        limit,
      };
      const res = await getDirectLeads(payload);
      const rows = res?.data?.data?.data || [];
      const pag = res?.data?.data?.pagination || {};
      setRegionAndBranchWiseCounts(res?.data?.data?.branch_counts || []);
      setLeadData(
        rows.map((item, idx) => ({
          ...item,
          row_num: (page - 1) * limit + idx + 1,
        })),
      );
      setPagination({
        page: pag.page || page,
        limit: pag.limit || limit,
        total: pag.total || 0,
        totalPages: pag.totalPages || 0,
      });
      setDirectLeadCount?.(pag.total || 0);
    } catch (error) {
      console.error("Failed to fetch direct leads:", error);
      setLeadData([]);
      setRegionAndBranchWiseCounts([]);
      CommonMessage("error", "Failed to load direct leads");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyFormLink = () => {
    const branchErr = selectValidator(copyBranchId);
    setCopyBranchError(branchErr);
    if (branchErr) {
      CommonMessage("error", "Please select a branch.");
      return;
    }
    const url = `${window.location.origin}/direct-lead-form/${copyBranchId}`;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        CommonMessage("success", "Direct Lead Form link copied!");
        setCopiedLink(true);
        if (copyTimeoutRef.current) {
          clearTimeout(copyTimeoutRef.current);
        }
        copyTimeoutRef.current = setTimeout(() => {
          setCopiedLink(false);
        }, 3000);
      })
      .catch(() => {
        CommonMessage("error", "Failed to copy link");
      });
  };

  const handlePickDirectLead = async (item) => {
    if (!item?.id || pickLoadingRow) return;
    const loginDetails = JSON.parse(
      localStorage.getItem("loginUserDetails") || "{}",
    );
    setPickLoadingRow(item.id);
    const nowIst = formatToBackendIST(new Date());
    try {
      await assignDirectLead({
        user_id: loginDetails?.user_id,
        lead_id: item.id,
        is_assigned: true,
        assigned_at: nowIst,
        last_activity_at: nowIst,
        is_converted: false,
      });

      const pickedData = {
        id: item.id,
        name: item.name,
        email: item.email,
        phone: item.phone,
        course: item.course || "",
        with_ai: item.with_ai,
        training: item.mode_of_class_name || "",
        region_name: item.region_name || "",
        branch_name: item.branch_name || "",
        preferred_branch_id: item.preferred_branch_id || null,
        preferred_branch_name: item.preferred_branch_name || "",
        how_do_you_know_acte: item.how_do_you_know_acte || "",
        batch_timing_name: item.batch_timing_name || "",
        batch_type_name: item.batch_type_name || "",
        enquiry_type: item.enquiry_type || "",
        prupose_of_doing_course: item.prupose_of_doing_course || "",
        comments: item.prupose_of_doing_course || "",
        is_direct_lead: true,
      };
      onPickLead?.(pickedData);
    } catch (error) {
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          error?.response?.data?.message ||
          "Something went wrong. Try again later",
      );
      fetchDirectLeadsData();
    } finally {
      setPickLoadingRow(null);
    }
  };

  const openCounsellingModal = (record) => {
    setCounsellingModalLead(record);
    setCounsellingText(record.counselling_comments || "");
    setCounsellingError("");
  };

  const handleSaveCounselling = async () => {
    const trimmed = String(counsellingText || "").trim();
    if (!trimmed) {
      setCounsellingError("Please enter counselling comment.");
      return;
    }
    const loginDetails = JSON.parse(
      localStorage.getItem("loginUserDetails") || "{}",
    );
    setCounsellingSaving(true);
    try {
      await updateDirectLeadCounselling({
        id: counsellingModalLead.id,
        counselling_comments: trimmed,
        user_id: loginDetails?.user_id,
      });
      CommonMessage("success", "Counselling comment updated!");
      setCounsellingModalLead(null);
      setCounsellingText("");
      setCounsellingError("");
      fetchDirectLeadsData();
    } catch (error) {
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          error?.response?.data?.message ||
          "Failed to update counselling comment",
      );
    } finally {
      setCounsellingSaving(false);
    }
  };

  const columns = [
    {
      title: "Sl. No",
      key: "row_num",
      dataIndex: "row_num",
      width: 65,
    },
    {
      title: "Created At",
      key: "created_date",
      dataIndex: "created_date",
      width: 150,
      render: (text) => (
        <EllipsisTooltip
          text={text ? moment(text).format("DD/MM/YYYY - HH:mm:ss") : "-"}
        />
      ),
    },
    {
      title: "Candidate",
      key: "name",
      dataIndex: "name",
      width: 245,
      render: (text, record) => {
        const isPickedConverted = Number(record.is_converted) === 1;
        const isExisting =
          !isPickedConverted && record.is_lead_alreadyExists === "Yes";
        const isActivelyPicked =
          !isPickedConverted &&
          !isExisting &&
          Boolean(record.assigned_to) &&
          Number(record.is_pick_expired) !== 1;
        const isPickingThis = pickLoadingRow === record.id;
        const pickedByLabel =
          record.assigned_to && record.assigned_to_name
            ? `${record.assigned_to} - ${record.assigned_to_name}`
            : record.assigned_to_name || record.assigned_to || "";

        return (
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "6px",
              }}
            >
              <span
                style={{
                  fontWeight: 600,
                  color: "#0f172a",
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <EllipsisTooltip text={text || "-"} />
              </span>
              {isPickedConverted ? (
                <Tooltip
                  color="#ffffff"
                  placement="top"
                  overlayInnerStyle={{
                    color: "#1e293b",
                    border: "1px solid #e2e8f0",
                    boxShadow: "0 4px 14px rgba(15, 23, 42, 0.12)",
                    borderRadius: "8px",
                    padding: "6px 10px",
                  }}
                  title={
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "4px",
                        fontSize: "11.5px",
                      }}
                    >
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          color: "#334155",
                          fontWeight: 500,
                        }}
                      >
                        <FiClock size={12} color="#4f46e5" />
                        <span>
                          Picked At:{" "}
                          <b>
                            {record.assigned_at
                              ? moment(record.assigned_at).format(
                                  "DD/MM/YYYY, hh:mm A",
                                )
                              : "-"}
                          </b>
                        </span>
                      </div>
                    </div>
                  }
                >
                  <span
                    className="directleads_status_tag"
                    style={{
                      background: "#eef2ff",
                      color: "#4338ca",
                      border: "1px solid #c7d2fe",
                      gap: "4px",
                      cursor: "pointer",
                    }}
                  >
                    <FiCheckCircle size={11} />
                    <span>Picked</span>
                  </span>
                </Tooltip>
              ) : isExisting ? (
                <span className="directleads_status_tag directleads_status_tag--existing">
                  Existing Lead
                </span>
              ) : isActivelyPicked ? (
                <Tooltip title={`Currently picking by ${pickedByLabel}`}>
                  <span className="directleads_status_tag directleads_status_tag--picked">
                    Picking ({record.assigned_to_name || record.assigned_to})
                  </span>
                </Tooltip>
              ) : isPickingThis ? (
                <Skeleton.Button
                  active
                  size="small"
                  shape="round"
                  style={{ width: 82, height: 20, minWidth: 82 }}
                />
              ) : (
                <Tooltip title="Click to pick this Fresh Lead">
                  <button
                    type="button"
                    disabled={Boolean(pickLoadingRow)}
                    onClick={() => handlePickDirectLead(record)}
                    className="directleads_status_tag directleads_status_tag--fresh directleads_status_tag--clickable"
                    style={{ gap: "4px" }}
                  >
                    <GiCardPickup size={13} />
                    <span>Fresh Lead</span>
                  </button>
                </Tooltip>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              {record.phone && (
                <FiPhoneCall
                  size={12}
                  color="#059669"
                  style={{ flexShrink: 0, cursor: "pointer" }}
                  onClick={() => {
                    window.location.href = `tel:${record.phone}`;
                  }}
                />
              )}
              <CandidateNumberWithWhatsApp
                text={`+91 ${record.phone}`}
                whatsapp={record.whatsapp}
                phoneCode={record.phone_code}
                whatsappPhoneCode={record.whatsapp_phone_code}
              />
            </div>
            {isPickedConverted && pickedByLabel && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "10.5px",
                  color: "#4338ca",
                  fontWeight: 500,
                  marginTop: "1px",
                }}
              >
                <FiUser size={10} />
                <span>{pickedByLabel}</span>
              </div>
            )}
            {isExisting &&
              (record.existing_assigned_to_view_id ||
                record.existing_assigned_to_name ||
                record.existing_assigned_to) && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                    fontSize: "10.5px",
                    color: "#dc2626",
                    fontWeight: 500,
                    marginTop: "1px",
                  }}
                >
                  <FiUser size={10} />
                  <span>
                    {record.existing_assigned_to_view_id &&
                    record.existing_assigned_to_name
                      ? `${record.existing_assigned_to_view_id} - ${record.existing_assigned_to_name}`
                      : record.existing_assigned_to_name ||
                        record.existing_assigned_to_view_id ||
                        record.existing_assigned_to}
                  </span>
                </div>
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
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Course",
      key: "course",
      dataIndex: "course",
      width: 165,
      render: (text, record) => (
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            maxWidth: "100%",
          }}
        >
          <EllipsisTooltip text={text || "-"} />
          {Number(record.with_ai) === 1 && (
            <span
              style={{
                flexShrink: 0,
                padding: "1px 7px",
                borderRadius: "999px",
                fontSize: "10px",
                fontWeight: 600,
                background: "#eef2ff",
                color: "#4338ca",
                border: "1px solid #c7d2fe",
                lineHeight: 1.5,
              }}
            >
              With AI
            </span>
          )}
        </div>
      ),
    },
    {
      title: "Region",
      key: "region_name",
      dataIndex: "region_name",
      width: 90,
      render: (text) => text || "-",
    },
    {
      title: "Branch",
      key: "branch_name",
      dataIndex: "branch_name",
      width: 110,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Mode",
      key: "mode_of_class_name",
      dataIndex: "mode_of_class_name",
      width: 90,
      render: (text) => text || "-",
    },
    {
      title: "Preferred Branch",
      key: "preferred_branch_name",
      dataIndex: "preferred_branch_name",
      width: 130,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Source",
      key: "how_do_you_know_acte",
      dataIndex: "how_do_you_know_acte",
      width: 120,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Batch Type",
      key: "batch_timing_name",
      dataIndex: "batch_timing_name",
      width: 95,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Batch Mode",
      key: "batch_type_name",
      dataIndex: "batch_type_name",
      width: 100,
      render: (text) => text || "-",
    },
    {
      title: "Enquiry Type",
      key: "enquiry_type",
      dataIndex: "enquiry_type",
      width: 135,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Purpose",
      key: "prupose_of_doing_course",
      dataIndex: "prupose_of_doing_course",
      width: 130,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Customer Status",
      key: "is_customer",
      dataIndex: "is_customer",
      width: 150,
      render: (_, record) => {
        const isExisting =
          record.is_lead_alreadyExists === "Yes" ||
          Number(record.is_converted) === 1;
        if (Number(record.is_customer) === 1) {
          return (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "3px" }}
            >
              <span
                className="directleads_status_tag directleads_status_tag--fresh"
                style={{ gap: "4px" }}
              >
                <FiCheckCircle size={11} />
                <span>Customer</span>
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "10.5px",
                  color: "#475569",
                  fontWeight: 500,
                }}
              >
                <FiCalendar size={10} color="#4f46e5" />
                <span>
                  DOJ:{" "}
                  {record.customer_date_of_joining
                    ? moment(record.customer_date_of_joining).format(
                        "DD/MM/YYYY",
                      )
                    : "-"}
                </span>
              </span>
            </div>
          );
        }
        if (isExisting) {
          return (
            <span
              className="directleads_status_tag"
              style={{
                background: "#f1f5f9",
                color: "#475569",
                border: "1px solid #e2e8f0",
              }}
            >
              Not Customer
            </span>
          );
        }
        return "-";
      },
    },
    {
      title: "Counselling",
      key: "counselling_comments",
      dataIndex: "counselling_comments",
      width: 140,
      fixed: "right",
      render: (text, record) => {
        const isExisting =
          Number(record.is_converted) !== 1 &&
          record.is_lead_alreadyExists === "Yes";
        if (!isExisting) return "-";

        const hasComment = Boolean(text && String(text).trim());
        const givenBy =
          record.counselling_by && record.counselling_by_name
            ? `${record.counselling_by} - ${record.counselling_by_name}`
            : record.counselling_by_name || record.counselling_by || "";

        if (!hasComment) {
          return (
            <button
              type="button"
              onClick={() => openCounsellingModal(record)}
              className="directleads_counselling_btn"
            >
              <span className="directleads_counselling_icon_badge">
                <FiMessageSquare size={10} />
              </span>
              <span>Add Counselling</span>
            </button>
          );
        }

        return (
          <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "6px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "#1e293b",
                  minWidth: 0,
                  flex: 1,
                }}
              >
                <EllipsisTooltip text={text} />
              </span>
              <Tooltip title="Edit Counselling Comment">
                <AiOutlineEdit
                  size={15}
                  color="#4f46e5"
                  style={{ cursor: "pointer", flexShrink: 0 }}
                  onClick={() => openCounsellingModal(record)}
                />
              </Tooltip>
            </div>
            {givenBy && (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "10.5px",
                  color: "#64748b",
                }}
              >
                <FiUser size={10} color="#6366f1" />
                <span>{givenBy}</span>
                {record.counselling_at && (
                  <span>
                    • {moment(record.counselling_at).format("DD MMM, hh:mm A")}
                  </span>
                )}
              </span>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <Row
        style={{ marginTop: "16px" }}
        align="middle"
        justify="space-between"
        gutter={[12, 12]}
      >
        <Col
          flex={isLargeScreen ? "1 1 0%" : "0 0 100%"}
          style={{ minWidth: 0 }}
        >
          <Row gutter={[12, 12]} align="middle">
            <Col
              flex={isLargeScreen ? "0 1 200px" : "1 1 180px"}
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
                          setPagination((prev) => ({ ...prev, page: 1 }));
                          fetchDirectLeadsData({ search: "", pageNumber: 1 });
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
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchValue(val);
                    if (searchTimeoutRef.current) {
                      clearTimeout(searchTimeoutRef.current);
                    }
                    searchTimeoutRef.current = setTimeout(() => {
                      setPagination((prev) => ({ ...prev, page: 1 }));
                      fetchDirectLeadsData({ search: val, pageNumber: 1 });
                    }, 400);
                  }}
                />
              </div>
            </Col>

            <Col flex={isLargeScreen ? "0 1 280px" : "0 1 250px"}>
              <CommonMuiCustomDatePicker
                label="Filter by Created Date"
                width="100%"
                dateFontSize="12.5px"
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  dispatch(
                    storeLeadFilterValues({
                      start_date: dates?.[0] || null,
                      end_date: dates?.[1] || null,
                    }),
                  );
                  setPagination((prev) => ({ ...prev, page: 1 }));
                  fetchDirectLeadsData({
                    startDate: dates?.[0] || null,
                    endDate: dates?.[1] || null,
                    pageNumber: 1,
                  });
                }}
              />
            </Col>
          </Row>
        </Col>

        <Col
          flex={isLargeScreen ? "none" : "0 0 100%"}
          style={{
            display: "flex",
            justifyContent: isLargeScreen ? "flex-end" : "flex-start",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <Popover
            trigger="click"
            placement="bottomRight"
            styles={{ body: { padding: 0, borderRadius: "12px" } }}
            content={
              <div
                style={{
                  width: "300px",
                  padding: "16px 18px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    borderBottom: "1px solid #f1f5f9",
                    paddingBottom: "12px",
                  }}
                >
                  <span
                    style={{
                      width: "32px",
                      height: "32px",
                      borderRadius: "8px",
                      backgroundColor: "#eef2ff",
                      color: "#5b69ca",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <FiLink size={15} />
                  </span>
                  <div>
                    <div
                      style={{
                        fontSize: "13.5px",
                        fontWeight: 600,
                        color: "#0f172a",
                        lineHeight: 1.3,
                      }}
                    >
                      Share Direct Lead Form Link
                    </div>
                    <div
                      style={{
                        fontSize: "11.5px",
                        color: "#64748b",
                        marginTop: "2px",
                        lineHeight: 1.35,
                      }}
                    >
                      Select a branch to copy the form link
                    </div>
                  </div>
                </div>
                <CommonSelectField
                  label="Select Branch"
                  required
                  height="36px"
                  labelFontSize="11.5px"
                  startAdornment={
                    <InputAdornment
                      position="start"
                      sx={{ mr: "8px", color: "#64748b" }}
                    >
                      <HiOutlineBuildingOffice2 size={14} />
                    </InputAdornment>
                  }
                  options={branchOptions}
                  value={copyBranchId}
                  onChange={(e) => {
                    const val = e.target.value || null;
                    setCopyBranchId(val);
                    setCopyBranchError(val ? "" : selectValidator(val));
                  }}
                  error={copyBranchError}
                  disableClearable={false}
                  errorFontSize={"9px"}
                />
                <Button
                  type="primary"
                  icon={
                    copiedLink ? <FiCheck size={13} /> : <FiCopy size={13} />
                  }
                  onClick={handleCopyFormLink}
                  className={`directleads_copy_link_btn ${copiedLink ? "copied" : ""}`}
                >
                  {copiedLink ? "Copied!" : "Copy Form Link"}
                </Button>
              </div>
            }
          >
            <button type="button" className="directleads_form_link_btn">
              <FiLink size={14} />
              <span>Form Link</span>
            </button>
          </Popover>
        </Col>
      </Row>

      <RegionBranchSummaryCard
        permissions={permissions}
        regionAndBranchWiseCounts={regionAndBranchWiseCounts}
        selectedRegionId={regionId}
        selectedBranchId={branchId}
        style={{ marginTop: "14px", marginBottom: "6px" }}
        onSelectRegion={(nextRegion) => {
          setRegionId(nextRegion);
          setBranchId(null);
          setPagination((prev) => ({ ...prev, page: 1 }));
          fetchDirectLeadsData({
            regionId: nextRegion,
            branchId: null,
            pageNumber: 1,
          });
        }}
        onSelectBranch={(nextBranch) => {
          setBranchId(nextBranch);
          setPagination((prev) => ({ ...prev, page: 1 }));
          fetchDirectLeadsData({
            regionId,
            branchId: nextBranch,
            pageNumber: 1,
          });
        }}
        onClearFilter={() => {
          setRegionId(null);
          setBranchId(null);
          setPagination((prev) => ({ ...prev, page: 1 }));
          fetchDirectLeadsData({
            regionId: null,
            branchId: null,
            pageNumber: 1,
          });
        }}
      />

      <div style={{ marginTop: "12px" }}>
        <CommonTable
          scroll={{ x: 1400 }}
          columns={columns}
          dataSource={leadData}
          dataPerPage={10}
          checkBox="false"
          loading={loading}
          size="small"
          className="questionupload_table"
          onPaginationChange={({ page, limit }) => {
            setPagination((prev) => ({ ...prev, page, limit }));
            fetchDirectLeadsData({ pageNumber: page, limit });
          }}
          limit={pagination.limit}
          page_number={pagination.page}
          totalPageNumber={pagination.total}
        />
      </div>

      <Modal
        title="Update Counselling Comment"
        open={Boolean(counsellingModalLead)}
        onCancel={() => {
          setCounsellingModalLead(null);
          setCounsellingError("");
        }}
        onOk={handleSaveCounselling}
        okText="Save"
        confirmLoading={counsellingSaving}
        destroyOnClose
      >
        {counsellingModalLead && (
          <div
            style={{ display: "flex", flexDirection: "column", gap: "10px" }}
          >
            <div style={{ fontSize: "12.5px", color: "#475569" }}>
              Candidate: <b>{counsellingModalLead.name}</b> (
              {counsellingModalLead.phone})
            </div>
            <div>
              <Input.TextArea
                rows={4}
                placeholder="Enter counselling comment..."
                value={counsellingText}
                onChange={(e) => {
                  setCounsellingText(e.target.value);
                  if (counsellingError && e.target.value.trim()) {
                    setCounsellingError("");
                  }
                }}
              />
              {counsellingError && (
                <div
                  style={{
                    color: "#dc2626",
                    fontSize: "11.5px",
                    marginTop: "4px",
                  }}
                >
                  {counsellingError}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
