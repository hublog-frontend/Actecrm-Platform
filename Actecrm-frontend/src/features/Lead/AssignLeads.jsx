import React, { useState, useEffect, useRef } from "react";
import {
  Row,
  Col,
  Tooltip,
  Button,
  Badge,
  Spin,
  Modal,
  Drawer,
  Checkbox,
} from "antd";
import { IoIosClose } from "react-icons/io";
import { CiSearch } from "react-icons/ci";
import { FiFilter } from "react-icons/fi";
import { FaRegEye, FaUserCheck } from "react-icons/fa";
import { LoadingOutlined } from "@ant-design/icons";
import { DownloadOutlined } from "@ant-design/icons";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import CommonDnd from "../Common/CommonDnd";
import { GiCardPickup } from "react-icons/gi";
import { PiShareFatBold } from "react-icons/pi";
import { LiaUserClockSolid } from "react-icons/lia";
import { MdOutlinePlaylistRemove } from "react-icons/md";
import { MdOutlineRefresh, MdOutlineCheckCircle } from "react-icons/md";
import CommonSelectField from "../Common/CommonSelectField";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import {
  getAllDownlineUsers,
  acknowledgeLead,
  getBranches,
  getBranchManagers,
  getManualAssignLeads,
  getUsers,
  getUsersByTheirRole,
  liveLeadManualAssign,
  moveLiveLeadToJunk,
  getUsersByRole,
  leadReEntry,
  getTableColumns,
  updateTableColumns,
} from "../ApiService/action";
import {
  addressValidator,
  formatToBackendIST,
  getCurrentandPreviousweekDate,
  selectValidator,
} from "../Common/Validation";
import CommonTable from "../Common/CommonTable";
import { useDispatch, useSelector } from "react-redux";
import { CommonMessage } from "../Common/CommonMessage";
import CommonSpinner from "../Common/CommonSpinner";
import CommonTextArea from "../Common/CommonTextArea";
import moment from "moment";
import { storeAssignLeadFilterValues } from "../Redux/Slice";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import DownloadTableAsCSV from "../Common/DownloadTableAsCSV";
import CustomerHistory from "../Customers/CustomerHistory";
import OverflowTooltip from "../Common/OverflowTooltip";

export default function AssignLeads({
  leadTypeOptions,
  refreshLeadFollowUp,
  refreshLeads,
  refreshJunkLeads,
  setAssignLeadCount,
  setAssignedPendingCount,
  onPickLead,
  refreshToggle,
}) {
  const dispatch = useDispatch();
  //permissions
  const permissions = useSelector((state) => state.userpermissions);
  //usestates
  const filterValuesFromRedux = useSelector(
    (state) => state.assignleadfiltervalues,
  );
  const tabName = useSelector((state) => state.leadmanageractivepage);
  const regionOptions = useSelector((state) => state.globalregionslist || []);
  const [searchValue, setSearchValue] = useState("");
  const [selectedBucket, setSelectedBucket] = useState("All Shared");
  const [freshSourceFilter, setFreshSourceFilter] = useState("all");
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [branchFilterOptions, setBranchFilterOptions] = useState([]);
  const searchTimeoutRef = useRef(null);
  const [bucketCounts, setBucketCounts] = useState({
    all_shared: 0,
    open: 0,
    assigned: 0,
    taken: 0,
    consigned: 0,
    website_leads: 0,
    lead_master: 0,
  });
  const [leadData, setLeadData] = useState([]);
  const [selectedDates, setSelectedDates] = useState(() =>
    getCurrentandPreviousweekDate(),
  );
  const [saleUsers, setSaleUsers] = useState([]);
  const [downloadButtonLoader, setDownloadButtonLoader] = useState(false);
  //pick lead drawer
  const [pickLeadItem, setPickLeadItem] = useState(null);
  const [buttonLoading, setButtonLoading] = useState(false);
  const [allDownliners, setAllDownliners] = useState([]);
  const [leadId, setLeadId] = useState(null);
  const [selectedRows, setSelectedRows] = useState([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [isActualLead, setIsActualLead] = useState(false);
  const [actualLeadItem, setActualLeadItem] = useState(null);
  //move modal
  const [isOpenMoveModal, setIsOpenMoveModal] = useState(false);
  const [isOpenAcknowledgeModal, setIsOpenAcknowledgeModal] = useState(false);
  const [acknowledgeLeadItem, setAcknowledgeLeadItem] = useState(null);
  //assign lead
  const [isOpenAssignModal, setIsOpenAssignModal] = useState(false);
  const [allUsersList, setAllUsersList] = useState([]);
  const [assignId, setAssignId] = useState(null);
  const [assignIdError, setAssignIdError] = useState("");
  const [modalAssignRegionId, setModalAssignRegionId] = useState(null);
  const [modalAssignRegionError, setModalAssignRegionError] = useState("");
  const [modalAssignBranchId, setModalAssignBranchId] = useState(null);
  const [modalAssignBranchError, setModalAssignBranchError] = useState("");
  const [modalAssignBranchOptions, setModalAssignBranchOptions] = useState([]);
  const [modalAssignUsersLoading, setModalAssignUsersLoading] = useState(false);
  const [modalAssignRegionManager, setModalAssignRegionManager] = useState({
    id: null,
  });
  const [modalAssignBranchManager, setModalAssignBranchManager] = useState({
    id: null,
  });
  //junk usestates
  const [isOpenJunkModal, setIsOpenJunkModal] = useState(false);
  const [junkComments, setJunkComments] = useState("");
  const [junkCommentsError, setJunkCommentsError] = useState("");
  const [liveLeadId, setLiveLeadId] = useState(null);
  //customer history usestates
  const [isOpenCustomerHistoryDrawer, setIsOpenCustomerHistoryDrawer] =
    useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);
  const [isOpenAddDrawer, setIsOpenAddDrawer] = useState(false);
  //loading
  const [loading, setLoading] = useState(true);
  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const formatDuration = (dateString) => {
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
      const hh = pad(Math.floor(totalSeconds / 3600));
      text = `${hh}h:${pad(minutes)}m`;
    } else {
      text = `${pad(days)}d:${pad(hours)}h:${pad(minutes)}m`;
    }

    return { text, hours: totalHours };
  };

  const nonChangeColumns = [
    // { title: "Sl. No", key: "row_num", dataIndex: "row_num", width: 60 },
    {
      title: "Assigned At",
      key: "assigned_date_ist",
      dataIndex: "assigned_date_ist",
      width: 160,
      render: (text) => {
        return (
          <p>{text ? moment(text).format("DD/MM/YYYY - HH:mm:ss") : "-"}</p>
        );
      },
    },
    {
      title: "Assigned Before",
      key: "assigned_before_ist",
      dataIndex: "assigned_date_ist",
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
      title: "Assign By",
      key: "assigned_by_user",
      dataIndex: "assigned_by_user",
      width: 90,
      render: (text, record) => {
        const lead_executive = `${record.assigned_by_view_user_id} - ${text}`;
        return (
          <OverflowTooltip
            title={lead_executive}
            children={record.assigned_by_view_user_id}
          />
        );
      },
    },
    {
      title: "Assigned Branch",
      key: "assigned_branch_name",
      dataIndex: "assigned_branch_name",
      width: 130,
      render: (text) => {
        return <EllipsisTooltip text={text || "-"} />;
      },
    },
    {
      title: "Assign To",
      key: "assigned_to_user",
      dataIndex: "assigned_to_user",
      width: 90,
      render: (text, record) => {
        const lead_executive = text
          ? `${record.assigned_to_view_user_id} - ${text}`
          : "-";
        return (
          <OverflowTooltip
            title={lead_executive}
            children={record.assigned_to_view_user_id}
          />
        );
      },
    },
    {
      title: "Candidate Name",
      key: "name",
      dataIndex: "name",
      width: 160,
      render: (text, record) => {
        return (
          <>
            {record.lead_type == "New" || record.lead_type == null ? (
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
                {text.length > 16 ? (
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
                      {text.slice(0, 15) + "..."}
                    </p>
                  </Tooltip>
                ) : (
                  <p style={{ fontSize: "12px" }}>{text}</p>
                )}
              </Badge>
            ) : (
              <p>{text}</p>
            )}
          </>
        );
      },
    },
    {
      title: "Course",
      key: "course",
      dataIndex: "course",
      width: 140,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    { title: "Mobile", key: "phone", dataIndex: "phone", width: 100 },
    {
      title: "Email",
      key: "email",
      dataIndex: "email",
      width: 140,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    ...(selectedBucket === "All Shared" || selectedBucket === "Assigned"
      ? [
          {
            title: "Location",
            key: "location",
            dataIndex: "location",
            width: 160,
            render: (text) => {
              return <EllipsisTooltip text={text} />;
            },
          },
          {
            title: "Origin",
            key: "domain_origin",
            dataIndex: "domain_origin",
            width: 90,
            hidden: permissions.includes("Show Origin in Live Leads")
              ? false
              : true,
            render: (text) => {
              return (
                <EllipsisTooltip
                  text={text ? (text == "Direct" ? "-" : text) : "-"}
                />
              );
            },
          },
        ]
      : []),
    {
      title: "Training Mode",
      key: "training",
      dataIndex: "training",
      fixed: "right",
      width: 140,
      render: (text) => {
        if (text.includes("Online")) {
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
        } else if (text.includes("Corporate")) {
          return (
            <div className="livelead_corporatetraining_container">
              <p>Corporate</p>
            </div>
          );
        } else {
          return <p>-</p>;
        }
      },
    },
    {
      title: "Comments",
      key: "comments",
      dataIndex: "comments",
      fixed: "right",
      width: 140,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Assignment Status",
      key: "assignment_status",
      dataIndex: "assignment_status",
      width: 140,
      fixed: "right",
      align: "center",
      render: (text, record) => {
        const status =
          text ||
          (record?.is_acknowledged == 1
            ? "Taken"
            : record?.assigned_to
              ? "Assigned"
              : "Open");
        const badgeStyle =
          status === "Open"
            ? {
                bg: "#fef3c7",
                color: "#b45309",
                border: "#fde68a",
              }
            : status === "Taken"
              ? {
                  bg: "#dcfce7",
                  color: "#15803d",
                  border: "#bbf7d0",
                }
              : {
                  bg: "#e0f2fe",
                  color: "#0369a1",
                  border: "#bae6fd",
                };
        return (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "2px 10px",
              borderRadius: "999px",
              fontSize: "11px",
              fontWeight: 600,
              backgroundColor: badgeStyle.bg,
              color: badgeStyle.color,
              border: `1px solid ${badgeStyle.border}`,
            }}
          >
            {status}
          </span>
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
        const getLoginUserDetails = localStorage.getItem("loginUserDetails");
        const convertAsJson = JSON.parse(getLoginUserDetails);
        const isTaken =
          record?.is_acknowledged == 1 || record?.assignment_status === "Taken";
        return (
          <div className="trainers_actionbuttonContainer">
            {record?.lead_entry_type == 1 ? (
              <Tooltip placement="bottom" title="Pick">
                <GiCardPickup
                  size={21}
                  color="#5b69ca"
                  className="trainers_action_icons"
                  onClick={() => {
                    handlePick(record);
                  }}
                />
              </Tooltip>
            ) : isTaken ? (
              <>
                <Tooltip
                  placement="bottom"
                  title={
                    record?.acknowledged_date
                      ? `Taken on ${moment(record.acknowledged_date).format("DD/MM/YYYY HH:mm")}`
                      : "Taken / Acknowledged"
                  }
                >
                  <MdOutlineCheckCircle size={18} color="#15803d" />
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "26px",
                      height: "26px",
                      borderRadius: "50%",
                      backgroundColor: "#dcfce7",
                      border: "1px solid #bbf7d0",
                    }}
                  >
                    <FaUserCheck size={13} color="#15803d" />
                  </span>
                </Tooltip>
                {record?.converted ? (
                  <Tooltip placement="bottom" title="View Customer Track">
                    <FaRegEye
                      color="#333"
                      size={14}
                      className="trainers_action_icons"
                      onClick={() => {
                        setSelectedCustomerId(record?.customer_id ?? null);
                        setIsOpenCustomerHistoryDrawer(true);
                      }}
                    />
                  </Tooltip>
                ) : null}
              </>
            ) : record.assigned_to == null ? (
              <>
                {record.assigned_by == convertAsJson?.user_id ? (
                  <Tooltip
                    placement="bottom"
                    title="Unable to pick because you marked this lead as Open"
                  >
                    <span
                      style={{ display: "inline-flex", cursor: "not-allowed" }}
                    >
                      <GiCardPickup
                        size={21}
                        color="#94a3b8"
                        style={{ opacity: 0.55, pointerEvents: "none" }}
                      />
                    </span>
                  </Tooltip>
                ) : (
                  <Tooltip placement="bottom" title="Pick Lead">
                    <GiCardPickup
                      size={21}
                      color="#059669"
                      className="trainers_action_icons"
                      onClick={() => {
                        setAcknowledgeLeadItem(record);
                        setIsOpenAcknowledgeModal(true);
                      }}
                    />
                  </Tooltip>
                )}
                {permissions.includes("Assign Lead") && (
                  <Tooltip placement="bottom" title="Assign to Executive">
                    <PiShareFatBold
                      size={19}
                      color="#f67f07"
                      className="trainers_action_icons"
                      onClick={() => openReAssignModal(record)}
                    />
                  </Tooltip>
                )}
              </>
            ) : (
              <>
                {record.assigned_to == convertAsJson?.user_id ? (
                  <Tooltip placement="bottom" title="Acknowledge">
                    <MdOutlineCheckCircle
                      size={19}
                      color="#3c9111"
                      className="trainers_action_icons"
                      onClick={() => {
                        setAcknowledgeLeadItem(record);
                        setIsOpenAcknowledgeModal(true);
                      }}
                    />
                  </Tooltip>
                ) : (
                  <Tooltip
                    placement="bottom"
                    title="Waiting for Acknowledgement"
                  >
                    <LiaUserClockSolid size={19} color="gray" />
                  </Tooltip>
                )}
                {permissions.includes("Assign Lead") && (
                  <Tooltip placement="bottom" title="Re-Assign">
                    <PiShareFatBold
                      size={18}
                      color="#5b69ca"
                      className="trainers_action_icons"
                      onClick={() => openReAssignModal(record)}
                    />
                  </Tooltip>
                )}
              </>
            )}

            {record?.lead_entry_type == 1 && (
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
            )}
          </div>
        );
      },
    },

    ...(selectedBucket === "Taken" || selectedBucket === "Consigned"
      ? [
          {
            title: "Is Customer",
            key: "converted",
            dataIndex: "converted",
            fixed: "right",
            width: 110,
            render: (text, record) =>
              text ? (
                <div style={{ display: "flex", gap: "8px" }}>
                  <p
                    className="customerdetails_text"
                    style={{ fontWeight: 700, color: "#3c9111" }}
                  >
                    Yes
                  </p>

                  <Tooltip
                    placement="bottom"
                    title="View Customer Track"
                    className="leadtable_comments_tooltip"
                  >
                    <FaRegEye
                      color="#333"
                      size={14}
                      style={{
                        marginTop: "3px",
                        cursor: "pointer",
                      }}
                      onClick={() => {
                        setSelectedCustomerId(record?.customer_id ?? null);
                        setIsOpenCustomerHistoryDrawer(true);
                      }}
                    />
                  </Tooltip>
                </div>
              ) : (
                <p
                  className="customerdetails_text"
                  style={{ color: "rgb(211, 47, 47)", fontWeight: 700 }}
                >
                  No
                </p>
              ),
          },
        ]
      : []),
  ];

  const [columns, setColumns] = useState(
    nonChangeColumns.map((col) => ({ ...col, isChecked: true })),
  );
  const [tableColumns, setTableColumns] = useState(nonChangeColumns);
  const [updateTableId, setUpdateTableId] = useState(null);
  const [isOpenFilterDrawer, setIsOpenFilterDrawer] = useState(false);
  const [checkAll, setCheckAll] = useState(true);

  useEffect(() => {
    if (columns.length > 0) {
      const allChecked = columns.every((col) => col.isChecked);
      setCheckAll(allChecked);
    }
  }, [columns]);

  const updateTableColumnsData = async (defaultColumns) => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const payload = {
      user_id: convertAsJson?.user_id,
      page_name: "Assign Leads",
      column_names: defaultColumns || columns,
    };
    try {
      await updateTableColumns(payload);
    } catch (error) {
      console.log("update table columns error", error);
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

      const filterPage = data.find((f) => f.page_name === "Assign Leads");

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

  useEffect(() => {
    if (columns.length > 0) {
      let currentColumns = columns;
      const missingColumns = nonChangeColumns.filter(
        (c) => !columns.some((col) => col.key === c.key),
      );

      if (missingColumns.length > 0) {
        const newCols = missingColumns.map((c) => ({ ...c, isChecked: true }));
        currentColumns = [...columns, ...newCols];
        setColumns(currentColumns);
      }

      const visibleColumns = currentColumns
        .filter((col) => col.isChecked)
        .map((col) => {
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
          return null;
        })
        .filter(Boolean);

      setTableColumns(visibleColumns);
    }
  }, [selectedBucket]);

  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    if (convertAsJson?.user_id) {
      getTableColumnsData(convertAsJson.user_id);
    }
  }, [permissions]);

  useEffect(() => {
    if (permissions.length >= 1) {
      const PreviousAndCurrentDate = getCurrentandPreviousweekDate();
      setSelectedDates([
        filterValuesFromRedux.start_date || PreviousAndCurrentDate[0],
        filterValuesFromRedux.end_date || PreviousAndCurrentDate[1],
      ]);
      setSearchValue(filterValuesFromRedux.searchValue);
      setPagination({
        page: filterValuesFromRedux.pageNumber,
        limit: filterValuesFromRedux.pageLimit,
      });
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);

      // getAllDownlineUsersData(convertAsJson?.user_id);
      getSaleUsersData();
    }
  }, [permissions]);

  const getSaleUsersData = async () => {
    const payload = {
      role: "SALE",
    };
    try {
      const response = await getUsersByRole(payload);
      console.log("get sale users response", response);
      setSaleUsers(response?.data?.data?.data || []);
    } catch (error) {
      setSaleUsers([]);
      console.log("get sale users error", error);
    }
  };

  useEffect(() => {
    if (permissions.length >= 1) {
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);

      getAllDownlineUsersData(convertAsJson?.user_id);
    }
  }, [refreshToggle]);

  const getAllDownlineUsersData = async (user_id) => {
    try {
      const response = await getAllDownlineUsers(user_id);
      console.log("all downlines response", response);
      const downliners = response?.data?.data || [];
      const downliners_ids = downliners.map((u) => {
        return u.user_id;
      });
      setAllDownliners(downliners_ids);
      fetchAllManualAssignLeadsData({
        downliners: downliners_ids,
      });
    } catch (error) {
      console.log("all downlines error", error);
    }
  };

  const fetchAllManualAssignLeadsData = (overrides = {}) => {
    const PreviousAndCurrentDate = getCurrentandPreviousweekDate();
    getManualAssignLeadsData(
      overrides.searchvalue !== undefined
        ? overrides.searchvalue
        : filterValuesFromRedux.searchValue,
      overrides.startDate !== undefined
        ? overrides.startDate
        : filterValuesFromRedux.start_date || PreviousAndCurrentDate[0],
      overrides.endDate !== undefined
        ? overrides.endDate
        : filterValuesFromRedux.end_date || PreviousAndCurrentDate[1],
      overrides.downliners !== undefined ? overrides.downliners : allDownliners,
      overrides.pageNumber !== undefined
        ? overrides.pageNumber
        : filterValuesFromRedux.pageNumber || 1,
      overrides.limit !== undefined
        ? overrides.limit
        : filterValuesFromRedux.pageLimit || 10,
      overrides.bucketName !== undefined
        ? overrides.bucketName
        : selectedBucket,
      overrides.sourceType !== undefined
        ? overrides.sourceType
        : freshSourceFilter,
      overrides.regionParam !== undefined
        ? overrides.regionParam
        : selectedRegion,
      overrides.branchParam !== undefined
        ? overrides.branchParam
        : selectedBranchId,
    );
  };

  const getBranchesFilterData = async (regionid) => {
    if (!regionid) {
      setBranchFilterOptions([]);
      return;
    }
    try {
      const response = await getBranches({ region_id: regionid });
      const branch_data = response?.data?.result || response?.data?.data || [];
      if (branch_data.length >= 1) {
        if (regionid == 1 || regionid == 2) {
          const reordered = [
            ...branch_data.filter((item) => item.name !== "Online"),
            ...branch_data.filter((item) => item.name === "Online"),
          ];
          setBranchFilterOptions(reordered);
        } else {
          setBranchFilterOptions(branch_data);
          if (regionid == 3) {
            const virtualId = branch_data[0]?.id || null;
            setSelectedBranchId(virtualId);
            fetchAllManualAssignLeadsData({
              pageNumber: 1,
              regionParam: regionid,
              branchParam: virtualId,
            });
          }
        }
      } else {
        setBranchFilterOptions([]);
      }
    } catch (error) {
      console.log("get branches error", error);
      setBranchFilterOptions([]);
    }
  };

  const getManualAssignLeadsData = async (
    searchvalue,
    startDate,
    endDate,
    downliners,
    pageNumber,
    limit,
    bucketName = selectedBucket,
    sourceType = freshSourceFilter,
    regionParam = selectedRegion,
    branchParam = selectedBranchId,
  ) => {
    setLoading(true);

    const payload = {
      ...(searchvalue && { search_filter: searchvalue }),
      start_date: startDate,
      end_date: endDate,
      ...(!permissions.includes("View All Assigned Leads")
        ? { user_ids: downliners }
        : {}),
      ...(regionParam ? { region: regionParam } : {}),
      ...(branchParam ? { branch: branchParam } : {}),
      ...(bucketName ? { bucket: bucketName } : {}),
      ...((bucketName === "All Shared" || bucketName === "Assigned") &&
      sourceType &&
      sourceType !== "all"
        ? { source_type: sourceType }
        : {}),
      page: pageNumber,
      limit: limit,
    };
    try {
      const response = await getManualAssignLeads(payload);
      console.log("get manual assign leads response", response);
      const data = response?.data?.data?.data || [];
      const pagination = response?.data?.data?.pagination;

      const all_shared = response?.data?.data?.all_shared || 0;
      const open = response?.data?.data?.open || 0;
      const assigned = response?.data?.data?.assigned || 0;
      const taken = response?.data?.data?.taken || 0;
      const consigned = response?.data?.data?.consigned || 0;
      const website_leads = response?.data?.data?.website_leads_count || 0;
      const lead_master = response?.data?.data?.lead_master_count || 0;
      const overall_pending_count =
        response?.data?.data?.overall_pending_count ?? open + assigned;
      setBucketCounts({
        all_shared,
        open,
        assigned,
        taken,
        consigned,
        website_leads,
        lead_master,
      });
      setLeadData(data);
      setAssignLeadCount(all_shared);
      if (setAssignedPendingCount) {
        setAssignedPendingCount(overall_pending_count);
      }
      setPagination({
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages: pagination.totalPages,
      });
      dispatch(
        storeAssignLeadFilterValues({
          pageNumber: pagination.page,
          pageLimit: pagination.limit,
        }),
      );
    } catch (error) {
      setLeadData([]);
      console.log("get manual assign leads error", error);
    } finally {
      setTimeout(() => {
        setLoading(false);
      }, 300);
    }
  };

  const handlePick = async (item) => {
    console.log("itemmmm", item);
    const pickedData = {
      id: item.id,
      name: item.name,
      email: item.email,
      phone: item.phone,
      location: item.location ? item.location : "",
      course: item.course ? item.course : "",
      training: item.training ? item.training : "",
      comments: item.comments ? item.comments : "",
      is_assign_lead: true,
    };
    if (onPickLead) {
      onPickLead(pickedData);
    } else {
      setPickLeadItem(pickedData);
      setIsOpenAddDrawer(true);
    }
  };

  const handleAcknowledgeLead = async () => {
    if (!acknowledgeLeadItem) return;
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    if (
      acknowledgeLeadItem.assigned_to == null &&
      acknowledgeLeadItem.assigned_by == convertAsJson?.user_id
    ) {
      CommonMessage(
        "error",
        "Unable to pick because you marked this lead as Open",
      );
      setIsOpenAcknowledgeModal(false);
      setAcknowledgeLeadItem(null);
      return;
    }
    setButtonLoading(true);
    try {
      const payload = {
        lead_id: acknowledgeLeadItem.id,
        acknowledged_by: convertAsJson?.user_id,
        acknowledged_date: moment().format("YYYY-MM-DD HH:mm:ss"),
        is_self_assigned: acknowledgeLeadItem?.is_self_assigned,
      };
      await acknowledgeLead(payload);
      CommonMessage("success", "Lead acknowledged successfully");
      setIsOpenAcknowledgeModal(false);
      setAcknowledgeLeadItem(null);
      const PreviousAndCurrentDate = getCurrentandPreviousweekDate();
      fetchAllManualAssignLeadsData({
        startDate: selectedDates[0]
          ? selectedDates[0]
          : PreviousAndCurrentDate[0],
        endDate: selectedDates[1]
          ? selectedDates[1]
          : PreviousAndCurrentDate[1],
      });
      if (refreshLeads) {
        refreshLeads();
      }
    } catch (error) {
      CommonMessage(
        "error",
        error?.response?.data?.details || "The lead is already picked",
      );
      setIsOpenAcknowledgeModal(false);
      setAcknowledgeLeadItem(null);
      fetchAllManualAssignLeadsData();
    } finally {
      setButtonLoading(false);
    }
  };

  const handleSelectedRow = (row) => {
    console.log("selected rowwww", row);
    setSelectedRows(row);
    const keys = row.map((item) => item.id); // or your unique row key
    setSelectedRowKeys(keys);
  };

  const handleMoveToLiveLead = async () => {
    console.log("selectedRowKeys", selectedRowKeys);
    setButtonLoading(true);
    const payload = {
      lead_ids: selectedRows.length >= 1 ? selectedRowKeys : [leadId],
      is_assigned: false,
    };
    try {
      await liveLeadManualAssign(payload);
      CommonMessage("success", "Updated");
      setTimeout(() => {
        setButtonLoading(false);
        setIsOpenMoveModal(false);
        setLeadId(null);
        setSelectedRows([]);
        setSelectedRowKeys([]);
        fetchAllManualAssignLeadsData();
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

  const handlePaginationChange = ({ page, limit }) => {
    dispatch(
      storeAssignLeadFilterValues({
        pageNumber: page,
        pageLimit: limit,
      }),
    );
    fetchAllManualAssignLeadsData({
      pageNumber: page,
      limit: limit,
    });
  };

  const handleSearch = (e) => {
    const val = e.target.value;
    setSearchValue(val);
    setLoading(true);
    dispatch(
      storeAssignLeadFilterValues({
        searchValue: val,
        pageNumber: 1,
        pageLimit: pagination.limit,
      }),
    );
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setPagination((prev) => ({
        ...prev,
        page: 1,
      }));
      fetchAllManualAssignLeadsData({
        searchvalue: val,
        pageNumber: 1,
      });
    }, 350);
  };

  const loadModalAssignBranchManagers = async (brId) => {
    if (!brId) {
      setModalAssignRegionManager({ id: null });
      setModalAssignBranchManager({ id: null });
      return;
    }
    try {
      const res = await getBranchManagers({ branch_id: brId });
      const branch_data = res?.data?.data?.[0];
      if (branch_data) {
        setModalAssignRegionManager({
          id: branch_data?.regional_manager_id || null,
        });
        if (branch_data?.regional_manager_id?.startsWith("HUB")) {
          setModalAssignBranchManager({ id: null });
        } else {
          setModalAssignBranchManager({
            id: branch_data?.branch_manager_id || null,
          });
        }
      }
    } catch (err) {
      console.log("loadModalAssignBranchManagers error", err);
    }
  };

  const getUsersData = async (
    regId = null,
    brId = null,
    includeOpen = false,
  ) => {
    setModalAssignUsersLoading(true);
    try {
      const response = await getUsersByTheirRole({
        ...(regId ? { region_id: regId } : {}),
        ...(brId ? { branch_id: brId } : {}),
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
      setAllUsersList(
        includeOpen ? [{ id: "OPEN", name: "Open" }, ...formatted] : formatted,
      );
    } catch (error) {
      setAllUsersList(includeOpen ? [{ id: "OPEN", name: "Open" }] : []);
      console.log("get all users error", error);
    } finally {
      setModalAssignUsersLoading(false);
    }
  };

  const loadModalAssignBranches = async (
    regId,
    autoSelectVirtual = true,
    includeOpen = false,
  ) => {
    if (!regId) {
      setModalAssignBranchOptions([]);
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
          setModalAssignBranchOptions(reordered);
        } else {
          setModalAssignBranchOptions(branch_data);
          if (regId == 3 && autoSelectVirtual) {
            const virtualBranchId = branch_data[0]?.id || null;
            setModalAssignBranchId(virtualBranchId);
            setModalAssignBranchError("");
            if (virtualBranchId) {
              getUsersData(regId, virtualBranchId, includeOpen);
              loadModalAssignBranchManagers(virtualBranchId);
            }
          }
        }
      } else {
        setModalAssignBranchOptions([]);
      }
    } catch (err) {
      console.log("loadModalAssignBranches error", err);
      setModalAssignBranchOptions([]);
    }
  };

  const openReAssignModal = async (record = null) => {
    const isLm = Boolean(record);
    setActualLeadItem(record);
    setIsActualLead(isLm);
    setIsOpenAssignModal(true);
    setAssignId(isLm && record?.assigned_to == null ? "OPEN" : null);
    setAssignIdError("");
    setModalAssignRegionError("");
    setModalAssignBranchError("");

    let defaultReg = record?.assigned_region_id || null;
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

    setModalAssignRegionId(defaultReg || null);
    setModalAssignBranchId(defaultBr || null);
    if (defaultReg) {
      await loadModalAssignBranches(defaultReg, !defaultBr, isLm);
    } else {
      setModalAssignBranchOptions([]);
    }
    if (defaultReg && defaultBr) {
      getUsersData(defaultReg, defaultBr, isLm);
      loadModalAssignBranchManagers(defaultBr);
    } else {
      getUsersData(defaultReg, defaultBr, isLm);
    }
  };

  const handleAssignLead = async () => {
    console.log("selectedRowKeys", selectedRowKeys, "accc", actualLeadItem);
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    const today = new Date();
    const regionValidate = selectValidator(modalAssignRegionId);
    const branchValidate = selectValidator(modalAssignBranchId);
    const userValidate = selectValidator(assignId);

    setModalAssignRegionError(regionValidate);
    setModalAssignBranchError(branchValidate);
    setAssignIdError(userValidate);

    if (regionValidate || branchValidate || userValidate) return;

    if (isActualLead) {
      const isBranchChanged =
        actualLeadItem?.assigned_branch_id != modalAssignBranchId ? 1 : 0;
      setButtonLoading(true);
      const reEntryPayload = {
        lead_ids: [actualLeadItem?.id],
        assign_date: formatToBackendIST(today),
        next_follow_up_date: null,
        next_followup_time: null,
        today_followup_date: null,
        assigned_to: assignId === "OPEN" ? null : assignId,
        updated_by: convertAsJson?.user_id,
        is_branch_changed: isBranchChanged,
        assigned_manager: isBranchChanged ? modalAssignRegionManager.id : null,
        branch_manager_id: isBranchChanged ? modalAssignBranchManager.id : null,
        assigned_branch_id: modalAssignBranchId,
        only_if_open: actualLeadItem?.assigned_to == null,
      };

      try {
        await leadReEntry(reEntryPayload);
        CommonMessage("success", "Lead Assigned");
        setTimeout(() => {
          setTimeout(() => {
            setButtonLoading(false);
            setIsOpenAssignModal(false);
            setAssignId(null);
            setAssignIdError("");
            setSelectedRows([]);
            setSelectedRowKeys([]);
            fetchAllManualAssignLeadsData();
          }, 300);
        }, 300);
      } catch (error) {
        console.log("lead create error", error);
        setButtonLoading(false);
        setIsOpenAssignModal(false);
        setAssignId(null);
        setAssignIdError("");
        setActualLeadItem(null);
        setIsActualLead(false);
        CommonMessage(
          "error",
          error?.response?.data?.details ||
            "Something went wrong. Try again later",
        );
        fetchAllManualAssignLeadsData();
      }
    } else {
      setButtonLoading(true);
      const payload = {
        user_id: assignId,
        assigned_by: convertAsJson?.id,
        lead_ids: selectedRows.length >= 1 ? selectedRowKeys : [liveLeadId],
        is_assigned: true,
        is_reassigned: false,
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
          setSelectedRows([]);
          setSelectedRowKeys([]);
          fetchAllManualAssignLeadsData();
        }, 300);
      } catch (error) {
        setButtonLoading(false);
        CommonMessage(
          "error",
          error?.response?.data?.details ||
            "Something went wrong. Try again later",
        );
      }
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
        fetchAllManualAssignLeadsData();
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

  const handleDownload = async () => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const payload = {
      ...(searchValue && { search_filter: searchValue }),
      // start_date: startDate,
      // end_date: endDate,
      ...(!permissions.includes("View All Assigned Leads")
        ? {
            user_ids:
              allDownliners.length > 0
                ? allDownliners
                : [convertAsJson?.user_id],
          }
        : {}),
      ...(selectedRegion ? { region: selectedRegion } : {}),
      ...(selectedBranchId ? { branch: selectedBranchId } : {}),
      ...(selectedBucket ? { bucket: selectedBucket } : {}),
      ...((selectedBucket === "All Shared" || selectedBucket === "Assigned") &&
      freshSourceFilter &&
      freshSourceFilter !== "all"
        ? { source_type: freshSourceFilter }
        : {}),
      page: 1,
      limit: 1000,
    };
    try {
      const response = await getManualAssignLeads(payload);
      console.log("get manual assign leads response", response);
      const download_data = response?.data?.data?.data || [];
      const alterColumns = tableColumns.filter(
        (f) => f.title !== "Action" && f.title !== "Assigned Before",
      );
      DownloadTableAsCSV(
        download_data,
        alterColumns,
        `${moment(selectedDates[0]).format("DD-MM-YYYY")} to ${moment(
          selectedDates[1],
        ).format("DD-MM-YYYY")} Assign Leads.csv`,
      );
      setTimeout(() => {
        setDownloadButtonLoader(false);
      }, 300);
    } catch (error) {
      setDownloadButtonLoader(false);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }
  };

  const drawerColumns = columns.filter((col) =>
    nonChangeColumns.some((c) => c.key === col.key),
  );

  const handleSetDrawerColumns = (updatedDrawerColumnsOrUpdater) => {
    setColumns((prevColumns) => {
      const updatedDrawerColumns =
        typeof updatedDrawerColumnsOrUpdater === "function"
          ? updatedDrawerColumnsOrUpdater(drawerColumns)
          : updatedDrawerColumnsOrUpdater;

      const hiddenColumns = prevColumns.filter(
        (col) => !nonChangeColumns.some((c) => c.key === col.key),
      );

      return [...updatedDrawerColumns, ...hiddenColumns];
    });
  };

  return (
    <div>
      <Row align="middle">
        <Col
          xs={24}
          sm={24}
          md={24}
          lg={
            permissions.includes("Region-Wise Filtering") &&
            permissions.includes("Branch-Wise Filtering")
              ? 18
              : permissions.includes("Branch-Wise Filtering")
                ? 15
                : 11
          }
        >
          <Row gutter={[12, 10]}>
            <Col flex="1 1 0%">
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
                          setSearchValue("");
                          setPagination({
                            page: 1,
                          });
                          dispatch(
                            storeAssignLeadFilterValues({
                              searchValue: null,
                              pageNumber: 1,
                              pageLimit: pagination.limit,
                            }),
                          );
                          fetchAllManualAssignLeadsData({
                            searchvalue: null,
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
            {permissions.includes("Region-Wise Filtering") && (
              <Col flex="0.8 1 0%">
                <CommonSelectField
                  height="33px"
                  label="Select Region"
                  labelMarginTop="0px"
                  labelFontSize="11px"
                  options={regionOptions}
                  value={selectedRegion}
                  disableClearable={false}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSelectedRegion(value);
                    setSelectedBranchId(null);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    if (value) {
                      getBranchesFilterData(value);
                    } else {
                      setBranchFilterOptions([]);
                    }
                    fetchAllManualAssignLeadsData({
                      pageNumber: 1,
                      regionParam: value,
                      branchParam: null,
                    });
                  }}
                />
              </Col>
            )}
            {permissions.includes("Branch-Wise Filtering") && (
              <Col flex="0.8 1 0%">
                <CommonSelectField
                  height="33px"
                  label="Select Branch"
                  labelMarginTop="0px"
                  labelFontSize="11px"
                  options={branchFilterOptions}
                  value={selectedBranchId}
                  disableClearable={false}
                  disabled={!selectedRegion || selectedRegion == 3}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSelectedBranchId(value);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                    fetchAllManualAssignLeadsData({
                      pageNumber: 1,
                      branchParam: value,
                    });
                  }}
                />
              </Col>
            )}
            <Col flex="1.4 1 0%">
              <CommonMuiCustomDatePicker
                width={"100%"}
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  dispatch(
                    storeAssignLeadFilterValues({
                      start_date: dates[0],
                      end_date: dates[1],
                      pageNumber: 1,
                      pageLimit: pagination.limit,
                    }),
                  );
                  setPagination({
                    page: 1,
                  });
                  fetchAllManualAssignLeadsData({
                    startDate: dates[0],
                    endDate: dates[1],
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
          lg={
            permissions.includes("Region-Wise Filtering") &&
            permissions.includes("Branch-Wise Filtering")
              ? 6
              : permissions.includes("Branch-Wise Filtering")
                ? 9
                : 13
          }
        >
          <div
            className="livelead_junkbutton_container"
            style={{ gap: selectedRows.length >= 1 ? "12px" : "0px" }}
          >
            {selectedRows.length >= 1 ? (
              <>
                {permissions.includes("Assign Lead") && (
                  <button
                    className="leadmanager_addleadbutton"
                    onClick={() => openReAssignModal(null)}
                  >
                    Assign Lead
                  </button>
                )}

                <Button
                  className="livelead_junkbutton"
                  onClick={() => {
                    setIsOpenJunkModal(true);
                  }}
                >
                  Move to Trash
                </Button>
              </>
            ) : (
              <>
                {permissions.includes("Download Leads") && (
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
                )}

                {permissions.includes("Download Leads") && (
                  <FiFilter
                    size={20}
                    color="#5b69ca"
                    style={{ cursor: "pointer", marginLeft: "10px" }}
                    onClick={() => {
                      setIsOpenFilterDrawer(true);
                      // getTableColumnsData is already called in useEffect on mount/deps change
                    }}
                  />
                )}
              </>
            )}
          </div>
        </Col>
      </Row>

      <div
        style={{
          marginTop: "15px",
          padding: "0 5px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "12px",
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          {[
            {
              key: "All Shared",
              label: "All Shared",
              count: bucketCounts.all_shared || 0,
              color: "#0f766e",
            },
            {
              key: "Open",
              label: "Open",
              count: bucketCounts.open || 0,
              color: "#d97706",
            },
            {
              key: "Assigned",
              label: "Assigned",
              count: bucketCounts.assigned || 0,
              color: "#1890ff",
            },
            {
              key: "Taken",
              label: "Taken",
              count: bucketCounts.taken || 0,
              color: "#15803d",
            },
            {
              key: "Consigned",
              label: "Consigned",
              count: bucketCounts.consigned || 0,
              color: "#ff7a45",
            },
          ].map((tab) => {
            const isActive = selectedBucket === tab.key;
            return (
              <div
                key={tab.key}
                className={`leadmanager_bucket ${isActive ? "active" : ""}`}
                onClick={() => {
                  if (isActive) return;
                  setSelectedBucket(tab.key);
                  dispatch(
                    storeAssignLeadFilterValues({
                      pageNumber: 1,
                      pageLimit: pagination.limit,
                    }),
                  );
                  setPagination((prev) => ({
                    ...prev,
                    page: 1,
                  }));
                  fetchAllManualAssignLeadsData({
                    bucketName: tab.key,
                    pageNumber: 1,
                  });
                }}
                style={{
                  border: `1px solid ${isActive ? tab.color : `${tab.color}66`}`,
                  backgroundColor: isActive ? tab.color : `${tab.color}15`,
                  color: isActive ? "#fff" : tab.color,
                  minWidth: "max-content",
                }}
              >
                {tab.label} {`( ${tab.count} )`}
              </div>
            );
          })}
        </div>

        {(selectedBucket === "All Shared" || selectedBucket === "Assigned") && (
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              background: "#ffffff",
              padding: "4px",
              borderRadius: "10px",
              border: "1px solid #e2e8f0",
              boxShadow: "0 1px 4px rgba(15, 23, 42, 0.05)",
            }}
          >
            {[
              {
                key: "all",
                label: "All",
                count:
                  selectedBucket === "All Shared"
                    ? bucketCounts.all_shared || 0
                    : bucketCounts.assigned || 0,
                color: "#2563eb",
                gradient: "linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)",
              },
              {
                key: "website_leads",
                label: "Live Leads",
                count: bucketCounts.website_leads || 0,
                color: "#059669",
                gradient: "linear-gradient(135deg, #059669 0%, #10b981 100%)",
              },
              {
                key: "lead_master",
                label: "Transferred Leads",
                count: bucketCounts.lead_master || 0,
                color: "#7c3aed",
                gradient: "linear-gradient(135deg, #7c3aed 0%, #8b5cf6 100%)",
              },
            ].map((opt) => {
              const isActive = freshSourceFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    if (isActive) return;
                    setFreshSourceFilter(opt.key);
                    dispatch(
                      storeAssignLeadFilterValues({
                        pageNumber: 1,
                        pageLimit: pagination.limit,
                      }),
                    );
                    setPagination((prev) => ({
                      ...prev,
                      page: 1,
                    }));
                    fetchAllManualAssignLeadsData({
                      bucketName: selectedBucket,
                      sourceType: opt.key,
                      pageNumber: 1,
                    });
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    border: isActive
                      ? "1px solid transparent"
                      : `1px solid ${opt.color}25`,
                    borderRadius: "7px",
                    padding: "4px 11px",
                    fontSize: "12px",
                    fontWeight: isActive ? 600 : 500,
                    cursor: "pointer",
                    background: isActive ? opt.gradient : `${opt.color}0d`,
                    color: isActive ? "#ffffff" : opt.color,
                    boxShadow: isActive ? `0 2px 6px ${opt.color}38` : "none",
                    transition: "all 0.18s ease",
                    whiteSpace: "nowrap",
                  }}
                >
                  {!isActive && (
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        backgroundColor: opt.color,
                        display: "inline-block",
                      }}
                    />
                  )}
                  <span>{opt.label}</span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: 700,
                      padding: "1px 6px",
                      borderRadius: "999px",
                      background: isActive
                        ? "rgba(255, 255, 255, 0.22)"
                        : `${opt.color}18`,
                      color: isActive ? "#ffffff" : opt.color,
                    }}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ marginTop: "20px" }}>
        <CommonTable
          scroll={{ x: 1500 }}
          columns={tableColumns.filter(
            (col) =>
              !(
                selectedBucket === "Consigned" &&
                (col.key === "assignment_status" || col.key === "action")
              ),
          )}
          dataSource={leadData}
          dataPerPage={10}
          checkBox={permissions.includes("Assign Lead") ? "true" : "false"}
          // checkBox={"false"}
          loading={loading}
          size="small"
          className="questionupload_table"
          selectedDatas={handleSelectedRow}
          selectedRowKeys={selectedRowKeys}
          onPaginationChange={handlePaginationChange} // callback to fetch new data
          limit={pagination.limit} // page size
          page_number={pagination.page} // current page
          totalPageNumber={pagination.total} // total rows
          getCheckboxProps={(record) => ({
            disabled: record?.lead_entry_type != 1,
            style: { display: record?.lead_entry_type == 1 ? "" : "none" },
          })}
        />
      </div>

      {/* move to live lead modal */}
      <Modal
        open={isOpenMoveModal}
        onCancel={() => {
          setIsOpenMoveModal(false);
          setLeadId(null);
        }}
        footer={false}
        closable={false}
        width={420}
      >
        <div className="junklead_movemodalContainer">
          <div className="junklead_movemodal_iconContainer">
            <MdOutlineRefresh size={21} color="#5b69ca" />
          </div>

          <p className="common_deletemodal_confirmdeletetext">
            Move to Live Lead
          </p>

          <p className="common_deletemodal_text">
            Are you sure want to move the Leads to Live Leads?
          </p>

          <div className="common_deletemodal_footerContainer">
            <Button
              className="common_deletemodal_cancelbutton"
              onClick={() => {
                setIsOpenMoveModal(false);
                setLeadId(null);
              }}
            >
              No
            </Button>
            {buttonLoading ? (
              <Button
                className="common_deletemodal_loading_deletebutton"
                type="primary"
              >
                <CommonSpinner />
              </Button>
            ) : (
              <Button
                className="common_deletemodal_deletebutton"
                onClick={handleMoveToLiveLead}
                type="primary"
              >
                Yes
              </Button>
            )}
          </div>
        </div>
      </Modal>

      <Modal
        open={isOpenAcknowledgeModal}
        onCancel={() => {
          setIsOpenAcknowledgeModal(false);
          setAcknowledgeLeadItem(null);
        }}
        footer={false}
        closable={false}
        centered
        width={410}
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            padding: "12px 8px 6px",
          }}
        >
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "50%",
              backgroundColor: "#eef2ff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: "14px",
              boxShadow: "0 4px 12px rgba(91, 105, 202, 0.16)",
            }}
          >
            {acknowledgeLeadItem?.assigned_to == null ? (
              <GiCardPickup size={25} color="#5b69ca" />
            ) : (
              <MdOutlineCheckCircle size={26} color="#5b69ca" />
            )}
          </div>

          <p
            style={{
              margin: 0,
              fontSize: "17px",
              fontWeight: 600,
              color: "#0f172a",
            }}
          >
            {acknowledgeLeadItem?.assigned_to == null
              ? "Pick Open Lead"
              : "Acknowledge Lead"}
          </p>

          <p
            style={{
              margin: "6px 0 0",
              fontSize: "13px",
              color: "#64748b",
              lineHeight: 1.5,
            }}
          >
            {acknowledgeLeadItem?.assigned_to == null
              ? "Are you sure you want to pick this open lead?"
              : "Are you sure you want to acknowledge this lead?"}
          </p>

          {acknowledgeLeadItem?.name && (
            <div
              style={{
                marginTop: "12px",
                padding: "6px 14px",
                borderRadius: "8px",
                backgroundColor: "#f8fafc",
                border: "1px solid #e2e8f0",
                fontSize: "12.5px",
                fontWeight: 600,
                color: "#334155",
              }}
            >
              {acknowledgeLeadItem.name}
              {acknowledgeLeadItem.course
                ? ` • ${acknowledgeLeadItem.course}`
                : ""}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "center",
              gap: "10px",
              marginTop: "22px",
              width: "100%",
            }}
          >
            <Button
              onClick={() => {
                setIsOpenAcknowledgeModal(false);
                setAcknowledgeLeadItem(null);
              }}
              disabled={buttonLoading}
              style={{
                height: "36px",
                minWidth: "96px",
                borderRadius: "8px",
                borderColor: "#cbd5e1",
                color: "#475569",
                fontWeight: 500,
              }}
            >
              Cancel
            </Button>
            <Button
              type="primary"
              loading={buttonLoading}
              onClick={handleAcknowledgeLead}
              style={{
                height: "36px",
                minWidth: "120px",
                borderRadius: "8px",
                backgroundColor: "#5b69ca",
                borderColor: "#5b69ca",
                color: "#ffffff",
                fontWeight: 600,
                boxShadow: "0 2px 8px rgba(91, 105, 202, 0.28)",
              }}
            >
              {acknowledgeLeadItem?.assigned_to == null
                ? "Yes, Pick Lead"
                : "Yes, Acknowledge"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* assign lead modal */}
      <Modal
        title={
          isActualLead
            ? actualLeadItem?.assigned_to == null
              ? "Assign Open Lead"
              : "Re-Assign Lead"
            : "Assign Leads"
        }
        open={isOpenAssignModal}
        onCancel={() => {
          setIsOpenAssignModal(false);
          setAssignId(null);
          setAssignIdError("");
          setModalAssignRegionError("");
          setModalAssignBranchError("");
          setActualLeadItem(null);
          setIsActualLead(false);
        }}
        footer={[
          <Button
            key="cancel"
            onClick={() => {
              setIsOpenAssignModal(false);
              setAssignId(null);
              setAssignIdError("");
              setModalAssignRegionError("");
              setModalAssignBranchError("");
              setActualLeadItem(null);
              setIsActualLead(false);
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
              {isActualLead && actualLeadItem?.assigned_to != null
                ? "Re-Assign"
                : "Assign"}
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
            value={modalAssignRegionId}
            options={regionOptions}
            error={modalAssignRegionError}
            height="36px"
            labelFontSize="12px"
            labelMarginTop="0px"
            onChange={(e) => {
              const val = e.target.value;
              setModalAssignRegionId(val);
              setModalAssignBranchId(null);
              setAssignId(isActualLead ? "OPEN" : null);
              setModalAssignRegionError(selectValidator(val));
              setModalAssignBranchError("");
              setAssignIdError("");
              setAllUsersList(
                isActualLead ? [{ id: "OPEN", name: "Open" }] : [],
              );
              setModalAssignRegionManager({ id: null });
              setModalAssignBranchManager({ id: null });
              loadModalAssignBranches(val, true, isActualLead);
            }}
          />

          <CommonSelectField
            label="Branch"
            required={true}
            value={modalAssignBranchId}
            options={modalAssignBranchOptions}
            error={modalAssignBranchError}
            height="36px"
            labelFontSize="12px"
            labelMarginTop="0px"
            disabled={!modalAssignRegionId || modalAssignRegionId == 3}
            onChange={(e) => {
              const val = e.target.value;
              setModalAssignBranchId(val);
              setAssignId(isActualLead ? "OPEN" : null);
              setModalAssignBranchError(selectValidator(val));
              setAssignIdError("");
              getUsersData(modalAssignRegionId, val, isActualLead);
              loadModalAssignBranchManagers(val);
            }}
          />

          <CommonSelectField
            label={
              modalAssignUsersLoading ? "Assign To (Loading...)" : "Assign To"
            }
            required={true}
            options={allUsersList}
            disabled={!modalAssignBranchId || modalAssignUsersLoading}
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

      <Modal
        title="Move to Trash"
        open={isOpenJunkModal}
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
        <div style={{ marginBottom: "20px" }}>
          <CommonTextArea
            label="Comments"
            required={false}
            onChange={(e) => {
              setJunkComments(e.target.value);
              setJunkCommentsError(addressValidator(e.target.value));
            }}
            value={junkComments}
            error={junkCommentsError}
          />
        </div>
      </Modal>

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
        onClose={() => setIsOpenFilterDrawer(false)}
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
          </Col>
        </Row>
        <div className="leadmanager_tablefiler_footer">
          <div className="leadmanager_submitlead_buttoncontainer">
            <button
              className="leadmanager_tablefilter_applybutton"
              onClick={async () => {
                const visibleColumns = columns
                  .filter((col) => col.isChecked)
                  .map((col) => {
                    const original = nonChangeColumns.find(
                      (c) => c.key === col.key,
                    );
                    if (original) {
                      return {
                        ...col,
                        width: original.width,
                        fixed: original.fixed,
                        hidden: original.hidden,
                        render: original.render,
                      };
                    }
                    return null;
                  })
                  .filter(Boolean);

                setTableColumns(visibleColumns);
                setIsOpenFilterDrawer(false);

                const getLoginUserDetails =
                  localStorage.getItem("loginUserDetails");
                const convertAsJson = JSON.parse(getLoginUserDetails);

                const payload = {
                  user_id: convertAsJson?.user_id,
                  id: updateTableId,
                  page_name: "Assign Leads",
                  column_names: columns,
                };

                try {
                  await updateTableColumns(payload);
                  setTimeout(() => {
                    getTableColumnsData(convertAsJson?.user_id);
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

      {/* customer history drawer */}
      <CustomerHistory
        customerId={selectedCustomerId}
        isOpen={isOpenCustomerHistoryDrawer}
        onClose={() => {
          setIsOpenCustomerHistoryDrawer(false);
          setSelectedCustomerId(null);
        }}
      />
    </div>
  );
}
