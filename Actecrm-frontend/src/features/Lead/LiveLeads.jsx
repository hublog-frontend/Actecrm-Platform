import React, { useState, useEffect, useRef } from "react";
import {
  Row,
  Col,
  Flex,
  Tooltip,
  Radio,
  Button,
  Drawer,
  Badge,
  Modal,
  Checkbox,
} from "antd";
import { IoFilter } from "react-icons/io5";
import { IoIosClose } from "react-icons/io";
import { CiSearch } from "react-icons/ci";
import { FiFilter, FiZap } from "react-icons/fi";
import { RedoOutlined } from "@ant-design/icons";
import {
  assignLiveLead,
  getAllDownlineUsers,
  getBranches,
  getLiveLeads,
  getTableColumns,
  getUsers,
  getUsersByTheirRole,
  liveLeadManualAssign,
  moveLiveLeadToJunk,
  updateTableColumns,
  deleteJunkLeads,
} from "../ApiService/action";
import {
  addressValidator,
  formatToBackendIST,
  getCurrentandPreviousweekDate,
  selectValidator,
} from "../Common/Validation";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import CommonTable from "../Common/CommonTable";
import { GiCardPickup } from "react-icons/gi";
import { RiDeleteBinLine } from "react-icons/ri";
import { MdOutlinePlaylistRemove, MdOutlineRefresh } from "react-icons/md";
import CommonSpinner from "../Common/CommonSpinner";
import AddLead from "./AddLead";
import { useDispatch, useSelector } from "react-redux";
import CommonDeleteModal from "../Common/CommonDeleteModal";
import { CommonMessage } from "../Common/CommonMessage";
import CommonTextArea from "../Common/CommonTextArea";
import {
  storeLiveLeadFilterType,
  storeLiveLeadSearchValue,
  storeLiveLeadSelectedDates,
} from "../Redux/Slice";
import CommonDnd from "../Common/CommonDnd";
import CommonSelectField from "../Common/CommonSelectField";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import moment from "moment";
import OverflowTooltip from "../Common/OverflowTooltip";

export default function LiveLead({
  activePage,
  setLiveLeadCount,
  leadTypeOptions,
  refreshLeadFollowUp,
  refreshLeads,
  refreshJunkLeads,
  refreshAssignLeads,
  onPickLead,
}) {
  //useref
  const searchRef = useRef("");
  const searchTimeoutRef = useRef(null);
  const datesRef = useRef([]);
  const paginationRef = useRef({ page: 1, limit: 10 });
  const addLeaduseRef = useRef();
  const hasLoadedColumnsRef = useRef(false);
  const latestRequestIdRef = useRef(0);
  const dispatch = useDispatch();
  //useselector
  const liveLeadSearchValue = useSelector((state) => state.liveleadsearchvalue);
  const liveLeadFilterType = useSelector((state) => state.liveleadfiltertype);
  const liveLeadSelecteDates = useSelector(
    (state) => state.liveleadselecteddates,
  );
  const reduxTabName = useSelector((state) => state.leadmanageractivepage);
  const tabName = activePage || reduxTabName;
  //permissions
  const permissions = useSelector((state) => state.userpermissions);
  //usestates
  const [selectedDates, setSelectedDates] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState("Lead");
  const selectedBucketRef = useRef("Lead");
  const [bucketCounts, setBucketCounts] = useState({
    live_leads: 0,
    trash_leads: 0,
  });
  const [searchValue, setSearchValue] = useState("");
  const [leadData, setLeadData] = useState([]);
  const [liveLeadAllCounts, setLiveLeadAllCounts] = useState(null);
  const [trashLeadAllCounts, setTrashLeadAllCounts] = useState(null);
  const [loginUserId, setLoginUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  //pick lead drawer
  const [isOpenAddDrawer, setIsOpenAddDrawer] = useState(false);
  const [pickLeadItem, setPickLeadItem] = useState(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [allDownliners, setAllDownliners] = useState([]);
  const [pickLoadingRow, setPickLoadingRow] = useState(null);
  //assign lead
  const regionOptions = useSelector((state) => state.globalregionslist || []);
  const [isOpenAssignModal, setIsOpenAssignModal] = useState(false);
  const [allUsersList, setAllUsersList] = useState([]);
  const [assignId, setAssignId] = useState(null);
  const [assignIdError, setAssignIdError] = useState("");
  const [assignRegionId, setAssignRegionId] = useState(null);
  const [assignBranchId, setAssignBranchId] = useState(null);
  const [assignBranchOptions, setAssignBranchOptions] = useState([]);
  const [assignUsersLoading, setAssignUsersLoading] = useState(false);
  //junk usestates
  const [isOpenJunkModal, setIsOpenJunkModal] = useState(false);
  const [junkComments, setJunkComments] = useState("");
  const [junkCommentsError, setJunkCommentsError] = useState("");
  const [liveLeadId, setLiveLeadId] = useState(null);
  const [selectedRows, setSelectedRows] = useState([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [isOpenMoveModal, setIsOpenMoveModal] = useState(false);
  const [isOpenDeleteModal, setIsOpenDeleteModal] = useState(false);
  //table filter usestates
  const [isOpenFilterDrawer, setIsOpenFilterDrawer] = useState(false);
  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  //table dnd
  const [checkAll, setCheckAll] = useState(false);
  const [updateTableId, setUpdateTableId] = useState(null);

  const formatDuration = (dateString) => {
    if (import.meta.env.PROD) {
      const created = new Date(dateString);
      const now = new Date();
      const diffMs = now - created;

      if (diffMs < 0) return { text: "00:00", hours: 0 };

      const totalSeconds = Math.floor(diffMs / 1000);
      const totalHours = totalSeconds / 3600;

      const days = Math.floor(totalSeconds / (24 * 3600));
      const hours = Math.floor((totalSeconds % (24 * 3600)) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);

      const pad = (n) => String(n).padStart(2, "0");

      let text = "";

      if (days === 0) {
        // HHh:MMm
        const hh = pad(Math.floor(totalSeconds / 3600));
        text = `${hh}h:${pad(minutes)}m`;
      } else {
        // DDd:HHh:MMm
        text = `${pad(days)}d:${pad(hours)}h:${pad(minutes)}m`;
      }

      return { text, hours: totalHours };
    } else {
      //dev
      // Time is coming with a +5h 30m IST offset, so subtract 5h 30m
      const createdUTC = new Date(dateString);
      const createdIST = new Date(createdUTC.getTime() - 5.5 * 60 * 60 * 1000);

      const now = new Date();
      const diffMs = now - createdIST;

      if (diffMs < 0) return { text: "00:00", hours: 0 };

      const totalSeconds = Math.floor(diffMs / 1000);
      const totalHours = totalSeconds / 3600;

      const days = Math.floor(totalSeconds / (24 * 3600));
      const hours = Math.floor((totalSeconds % (24 * 3600)) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);

      const pad = (n) => String(n).padStart(2, "0");

      let text = "";

      if (days === 0) {
        const hh = pad(Math.floor(totalSeconds / 3600));
        text = `${hh}h:${pad(minutes)}m`;
      } else {
        text = `${pad(days)}d:${pad(hours)}h:${pad(minutes)}m`;
      }

      return { text, hours: totalHours };
    }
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

  const nonChangeColumns = [
    {
      title: "Sl. No",
      key: "row_num",
      dataIndex: "row_num",
      width: 80,
      sorter: (a, b) => (a.name || "").localeCompare(b.name || ""),
    },
    {
      title: "Created Before",
      key: "created_date",
      dataIndex: "created_date",
      width: 130,
      render: (text) => {
        const { text: durationText, hours } = formatDuration(text);

        let bg = "";
        let color = "";

        if (hours <= 1) {
          bg = "rgba(0, 128, 0, 0.12)"; // light green
          color = "#0f8a0f"; // dark green
        } else if (hours > 1 && hours <= 24) {
          bg = "rgba(255, 165, 0, 0.15)"; // light orange
          color = "#d27a00"; // dark orange
        } else {
          bg = "rgba(255, 0, 0, 0.13)"; // light red
          color = "#c80000"; // dark red
        }

        return (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span
              style={{
                background: bg,
                color: color,
                padding: "3px 8px",
                borderRadius: "20px",
                fontSize: "11px",
                fontWeight: 600,
                display: "inline-block",
                minWidth: "75px",
                textAlign: "center",
              }}
            >
              {durationText}
            </span>
          </div>
        );
      },
    },
    {
      title: "Candidate Name",
      key: "name",
      dataIndex: "name",
      width: 180,
      render: (text, record) => {
        return (
          <Badge
            size="small"
            count={
              record.lead_type == "New" || record.lead_type == null
                ? "New"
                : "Existing"
            }
            offset={
              record.lead_type == "New" || record.lead_type == null
                ? [22, 0]
                : [30, 0]
            }
            color={
              record.lead_type == "New" || record.lead_type == null
                ? "#1e90ff"
                : "#d32f2f"
            }
            style={{ fontSize: "10px" }}
          >
            {String(text || "").length > 16 ? (
              <Tooltip
                color="#fff"
                placement="bottom"
                title={text}
                className="leadtable_comments_tooltip"
                styles={{
                  body: {
                    backgroundColor: "#fff", // Tooltip background
                    color: "#333", // Tooltip text color
                    fontWeight: 500,
                    fontSize: "13px",
                  },
                }}
              >
                <p style={{ cursor: "pointer", fontSize: "13px" }}>
                  {String(text || "").slice(0, 15) + "..."}
                </p>
              </Tooltip>
            ) : (
              <p style={{ fontSize: "13px" }}>{text || "-"}</p>
            )}
          </Badge>
        );
      },
    },
    {
      title: "Course",
      key: "course",
      dataIndex: "course",
      width: 170,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    { title: "Mobile", key: "phone", dataIndex: "phone", width: 120 },
    {
      title: "Email",
      key: "email",
      dataIndex: "email",
      width: 200,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Location",
      key: "location",
      dataIndex: "location",
      width: 140,
      sorter: (a, b) => (a.location || "").localeCompare(b.location || ""),
      sortDirections: ["ascend", "descend"],
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Origin",
      key: "domain_origin",
      dataIndex: "domain_origin",
      width: 90,
      hidden: permissions.includes("Show Origin in Live Leads") ? false : true,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Training Mode",
      key: "training",
      dataIndex: "training",
      fixed: "right",
      width: 140,
      render: (text) => {
        const modeText = String(text || "");
        if (modeText.includes("Online")) {
          return (
            <div className="livelead_onlinetraining_container">
              <p>Online</p>
            </div>
          );
        } else if (text.includes("Classroom")) {
          return (
            <div className="livelead_classroomtraining_container">
              <p>Classroom</p>
            </div>
          );
        } else {
          return (
            <div className="livelead_corporatetraining_container">
              <p>Corporate</p>
            </div>
          );
        }
      },
    },
    {
      title: "Comments",
      key: "comments",
      dataIndex: "comments",
      fixed: "right",
      width: 190,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Reason",
      key: "junk_reason",
      dataIndex: "junk_reason",
      fixed: "right",
      width: 140,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Moved By",
      key: "junk_by_user",
      dataIndex: "junk_by_user",
      fixed: "right",
      align: "center",
      width: 90,
      render: (text, record) => {
        const lead_executive = text
          ? `${record.junk_by_view_user_id} - ${text}`
          : text;
        return (
          <OverflowTooltip
            title={lead_executive}
            children={record.junk_by_view_user_id}
          />
        );
      },
    },
    {
      title: "Action",
      key: "action",
      dataIndex: "action",
      fixed: "right",
      width: 100,
      render: (text, record) => {
        return (
          <div className="trainers_actionbuttonContainer">
            <Tooltip placement="bottom" title="Pick">
              {pickLoadingRow == record.id ? (
                <GiCardPickup
                  size={26}
                  color="#5b69ca"
                  className="trainers_action_icons"
                  style={{ opacity: "0.7" }}
                />
              ) : (
                <GiCardPickup
                  size={26}
                  color="#5b69ca"
                  className="trainers_action_icons"
                  onClick={() => {
                    setPickLoadingRow(record.id);
                    handlePick(record);
                  }}
                />
              )}
            </Tooltip>
            <Tooltip placement="bottom" title="Move to Trash">
              <MdOutlinePlaylistRemove
                color="#d32f2f"
                size={20}
                className="trainers_action_icons"
                onClick={() => {
                  setLiveLeadId(record.id);
                  setIsOpenJunkModal(true);
                }}
              />
            </Tooltip>
          </div>
        );
      },
    },
  ];

  const [columns, setColumns] = useState(
    nonChangeColumns.map((col) => ({ ...col, isChecked: true })),
  );
  const [tableColumns, setTableColumns] = useState(nonChangeColumns);

  useEffect(() => {
    paginationRef.current = pagination;
  }, [pagination]);

  useEffect(() => {
    setTableColumns(nonChangeColumns);
  }, [permissions]);

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    // STOP polling/fetching if tab not equal
    if (tabName !== "live_leads") return;

    //redux values handling
    if (liveLeadSelecteDates.length >= 1) {
      setSelectedDates(liveLeadSelecteDates);
      datesRef.current = liveLeadSelecteDates;
    } else {
      const today = new Date();
      const todayArray = [
        moment(today).format("YYYY-MM-DD"),
        moment(today).format("YYYY-MM-DD"),
      ];
      setSelectedDates(todayArray);
      dispatch(storeLiveLeadSelectedDates(todayArray));
      datesRef.current = todayArray;
    }

    if (liveLeadSearchValue) {
      searchRef.current = liveLeadSearchValue;
      setSearchValue(liveLeadSearchValue);
    } else {
      searchRef.current = "";
      setSearchValue("");
    }

    // Store values in refs to avoid re-render
    paginationRef.current = { page: 1, limit: 10, total: 0, totalPages: 0 };

    // Initial API call
    const fetchAndUpdate = async () => {
      fetchAllLiveLeadsData({
        searchvalue: searchRef.current,
        startDate: datesRef.current[0],
        endDate: datesRef.current[1],
        pageNumber: paginationRef.current.page,
        limit: paginationRef.current.limit,
      });
    };

    // Initial call
    setLoading(true);
    fetchAndUpdate();

    // Fetch saved column preferences once on mount
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = getLoginUserDetails
      ? JSON.parse(getLoginUserDetails)
      : null;
    if (convertAsJson?.user_id) {
      setLoginUserId(convertAsJson.user_id);
      if (!hasLoadedColumnsRef.current) {
        hasLoadedColumnsRef.current = true;
        getTableColumnsData(convertAsJson.user_id);
      }
    }

    // Listen for real-time lead updates via WebSockets
    const handleSocketRefresh = () => {
      fetchAndUpdate();
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        fetchAndUpdate();
      }
    };

    window.addEventListener("refreshLiveLeads", handleSocketRefresh);
    window.addEventListener("visibilitychange", handleVisibilityChange);

    // Cleanup
    return () => {
      window.removeEventListener("refreshLiveLeads", handleSocketRefresh);
      window.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [tabName]);

  // useEffect(() => {
  //   console.log("acccccc", tabName);
  //   const DefaultStartDateAndEndDate = getCurrentandPreviousweekDate();
  //   setSelectedDates(DefaultStartDateAndEndDate);
  //   searchRef.current = null;
  //   filterTypeRef.current = 1;
  //   datesRef.current = DefaultStartDateAndEndDate;
  //   const initialPagination = { page: 1, limit: 10, total: 0, totalPages: 0 };
  //   paginationRef.current = initialPagination;
  //   if (tabName !== "live_leads") return; // Stop polling

  //   // Initial Call
  //   // Initial Call
  //   fetchAllLiveLeadsData({
  //     searchvalue: null,
  //     startDate: DefaultStartDateAndEndDate[0],
  //     endDate: DefaultStartDateAndEndDate[1],
  //     pageNumber: 1,
  //     limit: 10
  //   });
  //   setTimeout(() => {
  //     const getLoginUserDetails = localStorage.getItem("loginUserDetails");
  //     const convertAsJson = JSON.parse(getLoginUserDetails);
  //     getAllDownlineUsersData(convertAsJson?.user_id);
  //     setLoginUserId(convertAsJson?.user_id);
  //   }, 300);
  //   // Call every 5 seconds
  //   const interval = setInterval(() => {
  //     fetchAllLiveLeadsData({
  //       searchvalue: searchRef.current,
  //       startDate: datesRef.current[0],
  //       endDate: datesRef.current[1],
  //       pageNumber: paginationRef.current.page,
  //       limit: paginationRef.current.limit
  //     });
  //   }, 1000);

  //   // Cleanup interval when component unmounts
  //   return () => clearInterval(interval);
  // }, [tabName]);

  const getAllDownlineUsersData = async (user_id) => {
    try {
      const response = await getAllDownlineUsers(user_id);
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

  const fetchAllLiveLeadsData = (overrides = {}) => {
    getLiveLeadsData(
      overrides.searchvalue !== undefined
        ? overrides.searchvalue
        : searchRef.current || searchValue,
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.pageNumber !== undefined
        ? overrides.pageNumber
        : paginationRef.current?.page || pagination?.page || 1,
      overrides.limit !== undefined
        ? overrides.limit
        : paginationRef.current?.limit || pagination?.limit || 10,
      overrides.bucketName !== undefined
        ? overrides.bucketName
        : selectedBucketRef.current,
    );
  };

  const getLiveLeadsData = async (
    searchvalue,
    startDate,
    endDate,
    pageNumber,
    limit,
    bucketName = selectedBucketRef.current,
  ) => {
    const requestId = ++latestRequestIdRef.current;
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = getLoginUserDetails
      ? JSON.parse(getLoginUserDetails)
      : null;
    const normalizedSearch =
      typeof searchvalue === "string" ? searchvalue.trim() : searchvalue;
    const payload = {
      region_type: convertAsJson?.user_id,
      ...(bucketName ? { bucket: bucketName } : {}),
      ...(normalizedSearch ? { search_filter: normalizedSearch } : {}),
      // start_date: startDate,
      // end_date: endDate,
      page: pageNumber,
      limit: limit,
    };
    try {
      const response = await getLiveLeads(payload);
      if (requestId !== latestRequestIdRef.current) return;

      const paginations = response?.data?.data?.pagination || {
        page: pageNumber || 1,
        limit: limit || 10,
        total: 0,
        totalPages: 0,
      };

      const liveLeads = response?.data?.data?.bucket?.live_leads || 0;

      const trashLeads = response?.data?.data?.bucket?.trash_leads || 0;

      setBucketCounts({
        live_leads: liveLeads,
        trash_leads: trashLeads,
      });

      setLeadData(response?.data?.data?.data || []);
      const count = response?.data?.data?.lead_count || null;
      const trashCount = response?.data?.data?.trash_count || null;
      paginationRef.current = paginations;

      setLiveLeadAllCounts(count);
      setTrashLeadAllCounts(trashCount);
      setLiveLeadCount(liveLeads);
      setPagination({
        page: paginations.page,
        limit: paginations.limit,
        total: paginations.total,
        totalPages: paginations.totalPages,
      });
    } catch (error) {
      if (requestId !== latestRequestIdRef.current) return;
      setLeadData([]);
      setLiveLeadAllCounts(null);
      setTrashLeadAllCounts(null);
      console.log("get live lead error", error);
    } finally {
      if (requestId === latestRequestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const getTableColumnsData = async (user_id) => {
    if (!user_id) return;
    try {
      const response = await getTableColumns(user_id);

      const data = response?.data?.data || [];
      if (data.length === 0) {
        return updateTableColumnsData();
      }

      const filterPage = data.find((f) => f.page_name === "Live Leads");
      if (!filterPage) {
        setUpdateTableId(null);
        return updateTableColumnsData();
      }

      // --- ✅ Helper function to reattach render logic ---
      const attachRenderFunctions = (cols) =>
        cols.map((col) => {
          switch (col.key) {
            case "created_date":
              return {
                ...col,
                width: 130,
                render: (text) => {
                  const { text: durationText, hours } = formatDuration(text);

                  let bg = "";
                  let color = "";

                  if (hours <= 1) {
                    bg = "rgba(0, 128, 0, 0.12)"; // light green
                    color = "#0f8a0f"; // dark green
                  } else if (hours > 1 && hours <= 24) {
                    bg = "rgba(255, 165, 0, 0.15)"; // light orange
                    color = "#d27a00"; // dark orange
                  } else {
                    bg = "rgba(255, 0, 0, 0.13)"; // light red
                    color = "#c80000"; // dark red
                  }

                  return (
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <span
                        style={{
                          background: bg,
                          color: color,
                          padding: "3px 8px",
                          borderRadius: "20px",
                          fontSize: "11px",
                          fontWeight: 600,
                          display: "inline-block",
                          minWidth: "75px",
                          textAlign: "center",
                        }}
                      >
                        {durationText}
                      </span>
                    </div>
                  );
                },
              };
            case "name":
              return {
                ...col,
                width: 180,
                render: (text, record) => {
                  return (
                    <Badge
                      size="small"
                      count={
                        record.lead_type == "New" || record.lead_type == null
                          ? "New"
                          : "Existing"
                      }
                      offset={
                        record.lead_type == "New" || record.lead_type == null
                          ? [22, 0]
                          : [30, 0]
                      }
                      color={
                        record.lead_type == "New" || record.lead_type == null
                          ? "#1e90ff"
                          : "#d32f2f"
                      }
                      style={{ fontSize: "9px" }}
                    >
                      {String(text || "").length > 16 ? (
                        <Tooltip
                          color="#fff"
                          placement="bottom"
                          title={text}
                          className="leadtable_comments_tooltip"
                          styles={{
                            body: {
                              backgroundColor: "#fff", // Tooltip background
                              color: "#333", // Tooltip text color
                              fontWeight: 500,
                              fontSize: "12px",
                            },
                          }}
                        >
                          <p style={{ cursor: "pointer", fontSize: "12px" }}>
                            {String(text || "").slice(0, 15) + "..."}
                          </p>
                        </Tooltip>
                      ) : (
                        <p style={{ fontSize: "12px" }}>{text || "-"}</p>
                      )}
                    </Badge>
                  );
                },
              };
            case "course":
              return {
                ...col,
                width: 170,
                sorter: (a, b) =>
                  (a.course || "").localeCompare(b.course || ""),
                sortDirections: ["ascend", "descend"],
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
                },
              };
            case "phone":
              return {
                ...col,
                width: 120,
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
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
            case "location":
              return {
                ...col,
                width: 140,
                sorter: (a, b) =>
                  (a.location || "").localeCompare(b.location || ""),
                sortDirections: ["ascend", "descend"],
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
                },
              };
            case "training":
              return {
                ...col,
                width: 140,
                sorter: (a, b) =>
                  (a.training || "").localeCompare(b.training || ""),
                sortDirections: ["ascend", "descend"],
                render: (text) => {
                  const modeText = String(text || "");
                  if (modeText.includes("Online")) {
                    return (
                      <div className="livelead_onlinetraining_container">
                        <p>Online</p>
                      </div>
                    );
                  } else if (modeText.includes("Classroom")) {
                    return (
                      <div className="livelead_classroomtraining_container">
                        <p>Classroom</p>
                      </div>
                    );
                  } else {
                    return (
                      <div className="livelead_corporatetraining_container">
                        <p>Corporate</p>
                      </div>
                    );
                  }
                },
              };
            case "domain_origin": {
              return {
                ...col,
                width: 90,
                sorter: (a, b) =>
                  (a.domain_origin || "").localeCompare(b.domain_origin || ""),
                sortDirections: ["ascend", "descend"],
                hidden: permissions.includes("Show Origin in Live Leads")
                  ? false
                  : true,
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
                },
              };
            }
            case "comments":
              return {
                ...col,
                width: 190,
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
                },
              };
            case "junk_reason":
              return {
                ...col,
                title: "Reason",
                width: 140,
                render: (text) => {
                  return <EllipsisTooltip text={text} />;
                },
              };
            case "junk_by_user":
              return {
                ...col,
                title: "Moved By",
                align: "center",
                width: 90,
                render: (text, record) => {
                  const lead_executive = text
                    ? `${record.junk_by_view_user_id} - ${text}`
                    : text;
                  return (
                    <OverflowTooltip
                      title={lead_executive}
                      children={record.junk_by_view_user_id}
                    />
                  );
                },
              };
            case "action":
              return {
                ...col,
                fixed: "right",
                width: 100,
                render: (text, record) => {
                  return (
                    <div className="trainers_actionbuttonContainer">
                      {selectedBucketRef.current === "Trash" ? (
                        <>
                          {permissions.includes("Revert to Live Leads") && (
                            <Tooltip
                              placement="bottom"
                              title="Move to Live Leads"
                            >
                              <MdOutlineRefresh
                                size={20}
                                color="#5b69ca"
                                className="trainers_action_icons"
                                onClick={() => {
                                  setLiveLeadId(record.id);
                                  setIsOpenMoveModal(true);
                                }}
                              />
                            </Tooltip>
                          )}

                          {permissions.includes("Junk Leads Tab") && (
                            <Tooltip placement="bottom" title="Delete">
                              <RiDeleteBinLine
                                color="#d32f2f"
                                size={18}
                                className="trainers_action_icons"
                                onClick={() => {
                                  setLiveLeadId(record.id);
                                  setIsOpenDeleteModal(true);
                                }}
                              />
                            </Tooltip>
                          )}
                        </>
                      ) : (
                        <>
                          <Tooltip placement="bottom" title="Pick">
                            {pickLoadingRow == record.id ? (
                              <GiCardPickup
                                size={26}
                                color="#5b69ca"
                                className="trainers_action_icons"
                                style={{ opacity: "0.7" }}
                              />
                            ) : (
                              <GiCardPickup
                                size={26}
                                color="#5b69ca"
                                className="trainers_action_icons"
                                onClick={() => {
                                  setPickLoadingRow(record.id);
                                  handlePick(record);
                                }}
                              />
                            )}
                          </Tooltip>
                          <Tooltip placement="bottom" title="Move to Trash">
                            <MdOutlinePlaylistRemove
                              color="#d32f2f"
                              size={20}
                              className="trainers_action_icons"
                              onClick={() => {
                                setLiveLeadId(record.id);
                                setIsOpenJunkModal(true);
                              }}
                            />
                          </Tooltip>
                        </>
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

      const savedColKeys = filterPage.column_names.map((c) => c.key);
      const missingColumns = nonChangeColumns.filter(
        (c) => !savedColKeys.includes(c.key),
      );

      const mergedColumns = [
        ...filterPage.column_names,
        ...missingColumns.map((col) => ({ ...col, isChecked: true })),
      ];

      const allColumns = attachRenderFunctions(mergedColumns);
      const visibleColumns = attachRenderFunctions(
        mergedColumns.filter((col) => col.isChecked),
      );

      setColumns(allColumns);
      setTableColumns(visibleColumns);

      console.log("Visible columns:", visibleColumns);
    } catch (error) {
      console.error("get table columns error", error);
    }
  };

  const updateTableColumnsData = async () => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const payload = {
      user_id: convertAsJson?.user_id,
      page_name: "Live Leads",
      column_names: columns,
    };
    console.log("updateTableColumnsData", payload);
    try {
      await updateTableColumns(payload);
    } catch (error) {
      console.log("update table columns error", error);
    }
  };

  const handleSearch = (e) => {
    const input = e.target.value;
    setSearchValue(input);
    searchRef.current = input;
    dispatch(storeLiveLeadSearchValue(input));
    setLoading(true);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (!input) {
      paginationRef.current = { ...paginationRef.current, page: 1 };
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchAllLiveLeadsData({
        searchvalue: "",
        pageNumber: 1,
      });
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      paginationRef.current = { ...paginationRef.current, page: 1 };
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchAllLiveLeadsData({
        searchvalue: input,
        pageNumber: 1,
      });
    }, 400);
  };

  const handlePaginationChange = ({ page, limit }) => {
    setLoading(true);
    paginationRef.current = { ...paginationRef.current, page, limit };
    setPagination((prev) => ({ ...prev, page, limit }));
    fetchAllLiveLeadsData({
      searchvalue: searchRef.current,
      pageNumber: page,
      limit: limit,
    });
  };

  const handlePick = async (item) => {
    console.log("itemmmm", item);
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    setPickLoadingRow(item.id); // show loading only for this row
    const payload = {
      user_id: convertAsJson?.user_id,
      lead_id: item.id,
      is_assigned: true,
      assigned_at: formatToBackendIST(new Date()),
      last_activity_at: formatToBackendIST(new Date()),
      is_converted: false,
    };

    try {
      await assignLiveLead(payload);
      const pickedData = {
        id: item.id,
        name: item.name,
        email: item.email,
        phone: item.phone,
        domain_origin: item.domain_origin ? item.domain_origin : "",
        location: item.location ? item.location : "",
        course: item.course ? item.course : "",
        training: item.training ? item.training : "",
        comments: item.comments ? item.comments : "",
      };
      if (onPickLead) {
        onPickLead(pickedData);
      } else {
        setPickLeadItem(pickedData);
        setIsOpenAddDrawer(true);
      }
    } catch (error) {
      console.log("assign live lead error", error);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    } finally {
      setPickLoadingRow(null); // remove loading
    }
  };

  const getUsersData = async (regId = null, brId = null) => {
    setAssignUsersLoading(true);
    try {
      const response = await getUsersByTheirRole({
        ...(regId ? { region_id: regId } : {}),
        ...(brId ? { branch_id: brId } : {}),
        roles: [2],
      });
      const users = response?.data?.data || [];
      setAllUsersList(
        users.map((u) => ({
          id: u.user_id,
          name: `${u.view_user_id ? `${u.view_user_id} - ` : ""}${u.user_name}`,
        })),
      );
    } catch (error) {
      setAllUsersList([]);
      console.log("get all users error", error);
    } finally {
      setAssignUsersLoading(false);
    }
  };

  const loadAssignBranches = async (regId, autoSelectVirtual = true) => {
    if (!regId) {
      setAssignBranchOptions([]);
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
          setAssignBranchOptions(reordered);
        } else {
          setAssignBranchOptions(branch_data);
          if (regId == 3 && autoSelectVirtual) {
            const virtualBranchId = branch_data[0]?.id || null;
            setAssignBranchId(virtualBranchId);
            if (virtualBranchId) {
              getUsersData(regId, virtualBranchId);
            }
          }
        }
      } else {
        setAssignBranchOptions([]);
      }
    } catch (err) {
      console.log("loadAssignBranches error", err);
      setAssignBranchOptions([]);
    }
  };

  const openAssignModal = async () => {
    setAssignId(null);
    setAssignIdError("");
    setIsOpenAssignModal(true);
    try {
      const loginUser = JSON.parse(
        localStorage.getItem("loginUserDetails") || "{}",
      );
      if (loginUser?.view_user_id) {
        const res = await getUsers({ keyword: loginUser.view_user_id });
        const fullUser = res?.data?.data?.data?.[0];
        if (fullUser) {
          const regId = fullUser.region_id || null;
          const brId = fullUser.branch_id || null;
          setAssignRegionId(regId);
          setAssignBranchId(brId);
          if (regId) {
            await loadAssignBranches(regId, !brId);
          }
          getUsersData(regId, brId);
          return;
        }
      }
    } catch (err) {
      console.log("openAssignModal error", err);
    }
    getUsersData();
  };

  const handleSelectedRow = (row) => {
    console.log("selected rowwww", row);
    setSelectedRows(row);
    const keys = row.map((item) => item.id); // or your unique row key
    setSelectedRowKeys(keys);
  };

  const handleAssignLead = async () => {
    console.log("selectedRowKeys", selectedRowKeys);
    const userValidate = selectValidator(assignId);

    setAssignIdError(userValidate);

    if (userValidate) return;

    setButtonLoading(true);
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    const today = new Date();

    const payload = {
      user_id: assignId,
      assigned_by: convertAsJson?.id,
      lead_ids: selectedRows.length >= 1 ? selectedRowKeys : [liveLeadId],
      is_assigned: true,
      assigned_date: formatToBackendIST(today),
    };

    try {
      await liveLeadManualAssign(payload);
      CommonMessage("success", "Updated");
      setTimeout(() => {
        setButtonLoading(false);
        setIsOpenAssignModal(false);
        setAssignId(null);
        setAssignIdError("");
        setLiveLeadId(null);
        setSelectedRows([]);
        setSelectedRowKeys([]);
        fetchAllLiveLeadsData();
        refreshAssignLeads();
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

  const handleMoveToJunk = async () => {
    console.log("selectedRowKeys", selectedRowKeys);
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const commentsValidate = addressValidator(junkComments);

    setJunkCommentsError(commentsValidate);

    if (commentsValidate) return;

    setButtonLoading(true);
    const payload = {
      lead_ids: selectedRows.length >= 1 ? selectedRowKeys : [liveLeadId],
      is_junk: true,
      reason: junkComments,
      junk_by: convertAsJson?.user_id,
    };
    try {
      await moveLiveLeadToJunk(payload);
      CommonMessage("success", "Updated");
      setTimeout(() => {
        setButtonLoading(false);
        setIsOpenJunkModal(false);
        setLiveLeadId(null);
        setSelectedRows([]);
        setSelectedRowKeys([]);
        setJunkComments("");
        fetchAllLiveLeadsData();
        refreshJunkLeads();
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

  const handleMoveToLiveLead = async () => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    setButtonLoading(true);
    const payload = {
      lead_ids: selectedRows.length >= 1 ? selectedRowKeys : [liveLeadId],
      is_junk: false,
      junk_by: convertAsJson?.user_id,
    };
    try {
      await moveLiveLeadToJunk(payload);
      CommonMessage("success", "Restored to Live Leads");
      setTimeout(() => {
        setButtonLoading(false);
        setIsOpenMoveModal(false);
        setLiveLeadId(null);
        setSelectedRows([]);
        setSelectedRowKeys([]);
        fetchAllLiveLeadsData();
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

  const handleDelete = async () => {
    console.log("Hiiiiiiiiiii");

    setButtonLoading(true);
    const payload = {
      lead_ids: selectedRows.length >= 1 ? selectedRowKeys : [liveLeadId],
    };
    try {
      await deleteJunkLeads(payload);
      CommonMessage("success", "Deleted Successfully");
      setTimeout(() => {
        setButtonLoading(false);
        setIsOpenDeleteModal(false);
        setLiveLeadId(null);
        setSelectedRows([]);
        setSelectedRowKeys([]);
        fetchAllLiveLeadsData();
        refreshJunkLeads();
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

  return (
    <div>
      <Row>
        <Col xs={24} sm={24} md={24} lg={17}>
          <Row gutter={16}>
            <Col span={7}>
              <div className="overallduecustomers_filterContainer">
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
                          if (searchTimeoutRef.current) {
                            clearTimeout(searchTimeoutRef.current);
                          }
                          setSearchValue("");
                          dispatch(storeLiveLeadSearchValue(null));
                          setLoading(true);
                          searchRef.current = "";
                          paginationRef.current = {
                            ...paginationRef.current,
                            page: 1,
                          };
                          setPagination((prev) => ({
                            ...prev,
                            page: 1,
                          }));
                          fetchAllLiveLeadsData({
                            searchvalue: "",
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
                    padding: searchValue
                      ? "0px 26px 0px 0px"
                      : "0px 8px 0px 0px",
                  }}
                  value={searchValue}
                  onChange={handleSearch}
                />
              </div>
            </Col>
            <Col span={10}>
              {/* <CommonMuiCustomDatePicker
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  datesRef.current = dates;
                  dispatch(storeLiveLeadSelectedDates(dates));
                  setLoading(true);
                  setPagination({
                    page: 1,
                  });
                  fetchAllLiveLeadsData({
        startDate: dates[0],
        endDate: dates[1],
        pageNumber: 1
      });
                }}
              /> */}
            </Col>
          </Row>
        </Col>
        <Col xs={24} sm={24} md={24} lg={7}>
          <div className="livelead_junkbutton_container">
            {selectedRows.length >= 1 && (
              <>
                {permissions.includes("Assign Lead") && (
                  <button
                    className="leadmanager_addleadbutton"
                    onClick={openAssignModal}
                  >
                    Assign Lead
                  </button>
                )}

                {selectedBucketRef.current === "Trash" ? (
                  <Button
                    className="livelead_junkbutton"
                    onClick={() => {
                      setIsOpenDeleteModal(true);
                    }}
                  >
                    Delete
                  </Button>
                ) : (
                  <Button
                    className="livelead_junkbutton"
                    onClick={() => {
                      setIsOpenJunkModal(true);
                    }}
                  >
                    Move to Trash
                  </Button>
                )}
              </>
            )}
            <FiFilter
              size={20}
              color="#5b69ca"
              style={{
                cursor: "pointer",
                marginTop: selectedRows.length >= 1 ? "0px" : "5px",
              }}
              onClick={() => {
                setIsOpenFilterDrawer(true);
              }}
            />
            <Tooltip placement="top" title="Refresh">
              <Button
                className="leadmanager_refresh_button"
                onClick={() => {
                  fetchAllLiveLeadsData({
                    searchvalue: searchRef.current,
                    startDate: datesRef.current[0],
                    endDate: datesRef.current[1],
                    pageNumber: paginationRef.current.page,
                    limit: paginationRef.current.limit,
                  });
                }}
              >
                <RedoOutlined className="refresh_icon" spin={loading} />
              </Button>
            </Tooltip>
          </div>
        </Col>
      </Row>

      <div
        style={{
          marginTop: "15px",
          padding: "0 5px",
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
        }}
      >
        <div
          className={`leadmanager_bucket ${selectedBucket === "Lead" ? "active" : ""}`}
          onClick={() => {
            const newBucket = "Lead";
            setSelectedBucket(newBucket);
            selectedBucketRef.current = newBucket;
            setSelectedRows([]);
            setSelectedRowKeys([]);
            setLoading(true);
            paginationRef.current = { ...paginationRef.current, page: 1 };
            setPagination((prev) => ({ ...prev, page: 1 }));
            fetchAllLiveLeadsData({
              searchvalue: searchRef.current,
              startDate: datesRef.current[0],
              endDate: datesRef.current[1],
              pageNumber: 1,
              limit: paginationRef.current.limit,
              bucketName: newBucket,
            });
          }}
          style={{
            border: `1px solid ${selectedBucket === "Lead" ? "#1890ff" : "#1890ff66"}`,
            backgroundColor:
              selectedBucket === "Lead" ? "#1890ff" : "#1890ff15",
            color: selectedBucket === "Lead" ? "#fff" : "#1890ff",
            minWidth: "max-content",
            cursor: "pointer",
          }}
        >
          Live {`( ${bucketCounts.live_leads || 0} )`}
        </div>
        <div
          className={`leadmanager_bucket ${selectedBucket === "Trash" ? "active" : ""}`}
          onClick={() => {
            const newBucket = "Trash";
            setSelectedBucket(newBucket);
            selectedBucketRef.current = newBucket;
            setSelectedRows([]);
            setSelectedRowKeys([]);
            setLoading(true);
            paginationRef.current = { ...paginationRef.current, page: 1 };
            setPagination((prev) => ({ ...prev, page: 1 }));
            fetchAllLiveLeadsData({
              searchvalue: searchRef.current,
              startDate: datesRef.current[0],
              endDate: datesRef.current[1],
              pageNumber: 1,
              limit: paginationRef.current.limit,
              bucketName: newBucket,
            });
          }}
          style={{
            border: `1px solid ${selectedBucket === "Trash" ? "#ff4d4f" : "#ff4d4f66"}`,
            backgroundColor:
              selectedBucket === "Trash" ? "#ff4d4f" : "#ff4d4f15",
            color: selectedBucket === "Trash" ? "#fff" : "#ff4d4f",
            minWidth: "max-content",
            cursor: "pointer",
          }}
        >
          Trash {`( ${bucketCounts.trash_leads || 0} )`}
        </div>
      </div>

      {selectedBucket === "Trash" ? (
        <div className="livelead_today_summary_container">
          <p className="livelead_today_label">Region Summary</p>

          <div className="livelead_badge_item online">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#3c9111" }}
            />
            <p className="livelead_badge_text">
              Hub{" "}
              <span className="livelead_badge_count">
                {trashLeadAllCounts?.hub ?? "-"}
              </span>
            </p>
          </div>

          <div className="livelead_badge_item classroom">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#1e90ff" }}
            />
            <p className="livelead_badge_text">
              Chennai{" "}
              <span className="livelead_badge_count">
                {trashLeadAllCounts?.chennai ?? "-"}
              </span>
            </p>
          </div>

          <div className="livelead_badge_item corporate">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#607d8b" }}
            />
            <p className="livelead_badge_text">
              Bangalore{" "}
              <span className="livelead_badge_count">
                {trashLeadAllCounts?.bangalore ?? "-"}
              </span>
            </p>
          </div>

          <div className="livelead_badge_item total">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#5b69ca" }}
            />
            <p className="livelead_badge_text">
              Total{" "}
              <span className="livelead_badge_count">
                {trashLeadAllCounts?.total || 0}
              </span>
            </p>
          </div>
        </div>
      ) : (
        <div className="livelead_today_summary_container">
          <p className="livelead_today_label">Today</p>

          <div className="livelead_badge_item online">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#3c9111" }}
            />
            <p className="livelead_badge_text">
              Online{" "}
              <span className="livelead_badge_count">
                {liveLeadAllCounts?.online_count ?? "-"}
              </span>
            </p>
          </div>

          <div className="livelead_badge_item classroom">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#1e90ff" }}
            />
            <p className="livelead_badge_text">
              Classroom{" "}
              <span className="livelead_badge_count">
                {liveLeadAllCounts?.classroom_count ?? "-"}
              </span>
            </p>
          </div>

          <div className="livelead_badge_item corporate">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#607d8b" }}
            />
            <p className="livelead_badge_text">
              Corporate{" "}
              <span className="livelead_badge_count">
                {liveLeadAllCounts?.corporate_count ?? "-"}
              </span>
            </p>
          </div>

          <div className="livelead_badge_item total">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#5b69ca" }}
            />
            <p className="livelead_badge_text">
              Total{" "}
              <span className="livelead_badge_count">
                {liveLeadAllCounts?.total_count || 0}
              </span>
            </p>
          </div>

          <div className="avg_speed_to_lead_pill">
            <span className="avg_speed_to_lead_icon">
              <FiZap size={11} />
            </span>
            <span className="avg_speed_to_lead_label">Avg. speed-to-lead</span>
            <span className="avg_speed_to_lead_value">
              {formatSpeedToLead(liveLeadAllCounts?.avg_speed_to_lead_seconds)}
            </span>
          </div>
        </div>
      )}

      <div style={{ marginTop: "20px" }}>
        <CommonTable
          // scroll={{ x: 1300 }}
          scroll={{
            x: tableColumns.reduce(
              (total, col) => total + (col.width || 150),
              0,
            ),
          }}
          columns={tableColumns
            .filter((col) => {
              if (
                (col.key === "junk_reason" || col.key === "junk_by_user") &&
                selectedBucketRef.current !== "Trash"
              ) {
                return false;
              }
              if (
                col.key === "action" &&
                selectedBucketRef.current === "Trash"
              ) {
                const hasRestore = permissions.includes("Revert to Live Leads");
                const hasDelete = permissions.includes("Junk Leads Tab");
                if (!hasRestore && !hasDelete) {
                  return false;
                }
              }
              return true;
            })
            .map((col) => {
              if (col.key === "comments") {
                return {
                  ...col,
                  fixed: selectedBucketRef.current === "Trash" ? "" : "right",
                };
              }
              if (col.key === "junk_reason" || col.key === "junk_by_user") {
                return {
                  ...col,
                  fixed: "right",
                };
              }
              return col;
            })}
          dataSource={leadData}
          dataPerPage={10}
          loading={loading}
          size="small"
          className="questionupload_table"
          checkBox={
            selectedBucketRef.current === "Trash" &&
            !permissions.includes("Junk Leads Tab")
              ? "false"
              : true
          }
          selectedDatas={handleSelectedRow}
          selectedRowKeys={selectedRowKeys}
          onPaginationChange={handlePaginationChange} // callback to fetch new data
          limit={pagination.limit} // page size
          page_number={pagination.page} // current page
          totalPageNumber={pagination.total} // total rows
        />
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
              <p style={{ fontWeight: 400, fontSize: "13px" }}> Check All</p>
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
        onClose={() => {
          setIsOpenFilterDrawer(false);
        }}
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
                const visibleColumns = columns
                  .filter((col) => col.isChecked)
                  .map((col) => ({
                    ...col,
                    width: col.width || 150, // fallback width for consistent layout
                  }));
                console.log("visibleColumns", visibleColumns);
                setTableColumns(visibleColumns);
                setIsOpenFilterDrawer(false);

                const payload = {
                  user_id: loginUserId,
                  id: updateTableId,
                  page_name: "Live Leads",
                  column_names: columns,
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
        title="Add Lead"
        open={isOpenAddDrawer}
        onClose={async () => {
          const closingLeadId = pickLeadItem?.id;
          setIsOpenAddDrawer(false);
          setPickLeadItem(null);
          if (!closingLeadId) return;
          const getLoginUserDetails = localStorage.getItem("loginUserDetails");
          const convertAsJson = getLoginUserDetails
            ? JSON.parse(getLoginUserDetails)
            : null;
          const payload = {
            user_id: convertAsJson?.user_id,
            lead_id: closingLeadId,
            is_assigned: false,
          };

          try {
            await assignLiveLead(payload);
          } catch (error) {
            console.log("assign live lead error", error);
          }
        }}
        width="52%"
        style={{ position: "relative" }}
        id="leadform_addlead_drawer"
      >
        <AddLead
          ref={addLeaduseRef}
          key={pickLeadItem?.id || "empty"}
          leadTypeOptions={leadTypeOptions}
          updateLeadItem={null}
          setSaveOnlyLoading={setButtonLoading}
          setButtonLoading={setButtonLoading}
          setIsOpenAddDrawer={setIsOpenAddDrawer}
          liveLeadItem={pickLeadItem}
          callgetLeadsApi={(is_refreshjunk) => {
            console.log("is_refreshjunk", is_refreshjunk);
            if (is_refreshjunk == true) {
              setPickLeadItem(null);
              refreshJunkLeads();
              return;
            }
            setPickLeadItem(null);
            fetchAllLiveLeadsData();
            refreshLeadFollowUp();
            refreshLeads();
          }}
        />

        <div className="leadmanager_submitlead_buttoncontainer">
          <div style={{ display: "flex", gap: "12px" }}>
            <>
              {buttonLoading ? (
                <button className={"leadmanager_loadingupdateleadbutton"}>
                  <CommonSpinner />
                </button>
              ) : (
                <button
                  className={"leadmanager_updateleadbutton"}
                  onClick={() =>
                    addLeaduseRef.current.handleSubmit("Save Only")
                  }
                >
                  Submit
                </button>
              )}
            </>
          </div>
        </div>
      </Drawer>

      {/* delete modal */}
      {/* <CommonDeleteModal
        title="Move to Trash"
        open={isOpenJunkModal}
        onCancel={() => {
          setIsOpenJunkModal(false);
          setLiveLeadId(null);
        }}
        content="Are you sure want to move the Lead to Junk?"
        loading={buttonLoading}
        onClick={handleMoveToJunk}
      /> */}
      <Modal
        title="Move to Trash"
        open={isOpenJunkModal}
        width={"30%"}
        onCancel={() => {
          setIsOpenJunkModal(false);
          setLiveLeadId(null);
          setJunkComments("");
          setJunkCommentsError("");
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setIsOpenJunkModal(false);
              setLiveLeadId(null);
              setJunkComments("");
              setJunkCommentsError("");
            }}
            className="leads_coursemodal_cancelbutton"
          >
            Cancel
          </Button>,

          buttonLoading ? (
            <Button
              key="create"
              type="primary"
              style={{ width: "120px", opacity: 0.7 }}
            >
              <CommonSpinner />
            </Button>
          ) : (
            <Button
              key="create"
              type="primary"
              onClick={handleMoveToJunk}
              style={{ width: "120px" }}
            >
              Move to Trash
            </Button>
          ),
        ]}
      >
        <div style={{ marginBottom: "25px", marginTop: "20px" }}>
          <CommonSelectField
            label="Reason"
            required={true}
            options={[
              { id: "Data Incorrect", name: "Data Incorrect" },
              { id: "Data Re-Entry", name: "Data Re-Entry" },
            ]}
            onChange={(e) => {
              setJunkComments(e.target.value);
              setJunkCommentsError(addressValidator(e.target.value));
            }}
            value={junkComments}
            error={junkCommentsError}
          />
        </div>
      </Modal>

      {/* assign lead modal */}
      <Modal
        title="Assign Leads"
        open={isOpenAssignModal}
        onCancel={() => {
          setIsOpenAssignModal(false);
          setAssignId(null);
          setAssignIdError("");
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setIsOpenAssignModal(false);
              setAssignId(null);
              setAssignIdError("");
            }}
            className="leads_coursemodal_cancelbutton"
          >
            Cancel
          </Button>,

          buttonLoading ? (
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
              Assign
            </Button>
          ),
        ]}
        width="35%"
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            marginTop: "20px",
            marginBottom: "20px",
          }}
        >
          <CommonSelectField
            label="Region"
            options={regionOptions}
            value={assignRegionId}
            disableClearable={false}
            onChange={(e) => {
              const val = e.target.value;
              setAssignRegionId(val);
              setAssignBranchId(null);
              setAssignId(null);
              setAssignIdError("");
              if (val) {
                loadAssignBranches(val);
                if (val != 3) {
                  getUsersData(val, null);
                }
              } else {
                setAssignBranchOptions([]);
                getUsersData();
              }
            }}
          />
          <CommonSelectField
            label="Branch"
            options={assignBranchOptions}
            value={assignBranchId}
            disableClearable={false}
            disabled={!assignRegionId || assignRegionId == 3}
            onChange={(e) => {
              const val = e.target.value;
              setAssignBranchId(val);
              setAssignId(null);
              setAssignIdError("");
              getUsersData(assignRegionId, val);
            }}
          />
          <CommonSelectField
            label={assignUsersLoading ? "Assign To (Loading...)" : "Assign To"}
            options={allUsersList}
            disabled={assignUsersLoading}
            onChange={(e) => {
              setAssignId(e.target.value);
              setAssignIdError(selectValidator(e.target.value));
            }}
            value={assignId}
            error={assignIdError}
          />
        </div>
      </Modal>

      <Modal
        centered
        open={isOpenMoveModal}
        footer={null}
        onCancel={() => {
          setIsOpenMoveModal(false);
          setLiveLeadId(null);
        }}
        closable={false}
        width={420}
      >
        <div
          className="junklead_movemodalContainer"
          style={{ marginTop: "0px" }}
        >
          <div className="junklead_movemodal_iconContainer">
            <MdOutlineRefresh size={24} color="#5b69ca" />
          </div>

          <p className="common_deletemodal_confirmdeletetext">
            Move to Live Leads
          </p>

          <p
            className="common_deletemodal_text"
            style={{ textAlign: "center" }}
          >
            Are you sure you want to restore this lead to Live Leads?
          </p>

          <div
            className="common_deletemodal_footerContainer"
            style={{ marginBottom: "8px" }}
          >
            <Button
              className="common_deletemodal_cancelbutton"
              onClick={() => {
                setIsOpenMoveModal(false);
                setLiveLeadId(null);
              }}
            >
              No
            </Button>
            {buttonLoading ? (
              <Button
                className="common_deletemodal_loading_deletebutton"
                style={{ backgroundColor: "#5b69ca", borderColor: "#5b69ca" }}
                type="primary"
              >
                <CommonSpinner />
              </Button>
            ) : (
              <Button
                className="common_deletemodal_deletebutton"
                style={{
                  backgroundColor: "#5b69ca",
                  borderColor: "#5b69ca",
                  color: "#fff",
                }}
                onClick={handleMoveToLiveLead}
                type="primary"
              >
                Yes
              </Button>
            )}
          </div>
        </div>
      </Modal>

      <CommonDeleteModal
        open={isOpenDeleteModal}
        onCancel={() => {
          setIsOpenDeleteModal(false);
          setLiveLeadId(null);
        }}
        title="Delete Lead"
        content="Are you sure want to delete the Lead?"
        onClick={handleDelete}
        loading={buttonLoading}
      />
    </div>
  );
}
