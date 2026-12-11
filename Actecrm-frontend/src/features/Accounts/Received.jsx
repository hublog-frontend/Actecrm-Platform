import React, { useState, useEffect, useRef } from "react";
import {
  Row,
  Col,
  Tooltip,
  Flex,
  Radio,
  Button,
  Drawer,
  Checkbox,
  Skeleton,
  Upload,
  Divider,
  Modal,
} from "antd";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import { IoIosClose } from "react-icons/io";
import { CiSearch } from "react-icons/ci";
import { FiFilter } from "react-icons/fi";
import { DownloadOutlined } from "@ant-design/icons";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import {
  formatToBackendIST,
  getPreviousYearDec26ToCurrentYearDec25,
} from "../Common/Validation";
import {
  getAllDownlineUsers,
  updateTableColumns,
  getPaymentRecievedList,
  getCustomerById,
  getBranches,
  getUsers,
  accountsOverallCounts,
} from "../ApiService/action";
import { useSelector } from "react-redux";
import CommonTable from "../Common/CommonTable";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import moment from "moment";
import { CommonMessage } from "../Common/CommonMessage";
import CommonDnd from "../Common/CommonDnd";
import ParticularCustomerDetails from "../Customers/ParticularCustomerDetails";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import FinanceVerify from "../Customers/FinanceVerify";
import CommonSpinner from "../Common/CommonSpinner";
import DraggableStudentModal from "../Common/DraggableStudentModal";
import CommonSelectField from "../Common/CommonSelectField";
import "./styles.css";
import DownloadTableAsCSV from "../Common/DownloadTableAsCSV";
import OverflowTooltip from "../Common/OverflowTooltip";
import CustomerOverview from "../Customers/CustomerOverview";
import CustomerOverviewSkeleton from "../Customers/CustomerOverviewSkeleton";

export default function Received({
  filterData,
  setReceivedCount,
  setReceivableCount,
  setFeeHistoryCount,
  setRefundCount,
  setServerCount,
  allTableColumns,
  refreshTableColumns,
}) {
  const mounted = useRef(false);
  const financeVerifyRef = useRef();
  const searchTimeoutRef = useRef(null);
  const [paymentType, setPaymentType] = useState("NEW");
  const [statusCount, setStatusCount] = useState({});

  useEffect(() => {
    if (filterData && mounted.current && allDownliners.length > 0) {
      const startDate = new Date(filterData.startDate);
      const endDate = new Date(filterData.endDate);
      setSelectedDates([startDate, endDate]);
      fetchReceivedPaymentsData({});
    }
  }, [filterData]);

  //permissions
  const permissions = useSelector((state) => state.userpermissions);
  const childUsers = useSelector((state) => state.childusers);
  const downlineUsers = useSelector((state) => state.downlineusers);
  //regions
  const regionOptions = useSelector((state) => state.globalregionslist);

  const [searchValue, setSearchValue] = useState("");
  const [receivedPaymentsData, setReceivedPaymentsData] = useState([]);
  const [customerDetails, setCustomerDetails] = useState(null);
  const [isOpenDetailsDrawer, setIsOpenDetailsDrawer] = useState(false);
  const [selectedDates, setSelectedDates] = useState([]);
  const [totalAmountOfReceived, setTotalAmountOfReceived] = useState(null);
  //verify payment
  const [isStatusUpdateDrawer, setIsStatusUpdateDrawer] = useState(false);
  const [drawerContentStatus, setDrawerContentStatus] = useState("");
  const [isStatusUpdateDrawerLoading, setIsStatusUpdateDrawerLoading] =
    useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState("");
  const [isOpenCustomerDetailsModal, setIsOpenCustomerDetailsModal] =
    useState(false);
  const [loginUserId, setLoginUserId] = useState("");
  const [loading, setLoading] = useState(true);
  const [downloadLoading, setDownloadLoading] = useState(false);

  //lead executive filter
  const [subUsers, setSubUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState([]);
  const prevSelectedUserIdRef = useRef("[]");
  const [allDownliners, setAllDownliners] = useState([]);
  const [defaultAllDownliners, setDefaultAllDownliners] = useState([]);
  //filter usestates
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [branchOptions, setBranchOptions] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState(null);

  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const nonChangeColumns = [
    {
      title: "Entry Date",
      key: "entry_date",
      dataIndex: "entry_date",
      width: 120,
      fixed: "left",
      render: (text) => {
        return <p>{moment(text).format("DD/MM/YYYY")}</p>;
      },
    },
    {
      title: "Paid Date",
      key: "paid_date",
      dataIndex: "paid_date",
      width: 120,
      fixed: "left",
      render: (text) => {
        return <p>{moment(text).format("DD/MM/YYYY")}</p>;
      },
    },
    ...(paymentType === "REPAYMENT"
      ? [
          {
            title: "T.Days Count",
            key: "total_days_taken",
            dataIndex: "total_days_taken",
            width: 120,
            sorter: (a, b) =>
              moment(a.total_days_taken).valueOf() -
              moment(b.total_days_taken).valueOf(),
            sortDirections: ["ascend", "descend"],
          },
        ]
      : []),
    {
      title: "Region",
      key: "region_name",
      dataIndex: "region_name",
      width: 120,
      render: (text) => {
        return <EllipsisTooltip text={text ? text : "-"} />;
      },
    },
    {
      title: "Place Of Sale",
      key: "branch_name",
      dataIndex: "branch_name",
      width: 120,
      render: (text) => {
        return <EllipsisTooltip text={text ? text : "-"} />;
      },
    },
    {
      title: "Mode Of Training",
      key: "mode_of_class",
      dataIndex: "mode_of_class",
      width: 125,
      render: (text) => {
        return <EllipsisTooltip text={text ? text : "-"} />;
      },
    },
    {
      title: "Place Of Service",
      key: "place_of_service_name",
      dataIndex: "place_of_service_name",
      width: 120,
      render: (text) => {
        return <EllipsisTooltip text={text ? text : "-"} />;
      },
    },
    ...(permissions.includes("Show Lead Executive Id")
      ? [
          {
            title: "Collected By",
            key: "collected_by",
            dataIndex: "collected_by",
            width: 100,
            render: (text, record) => {
              const user = `${record.collected_by_view_user_id} - ${text}`;
              return (
                <div style={{ textAlign: "center", width: "100%" }}>
                  <OverflowTooltip
                    title={user}
                    children={record.collected_by_view_user_id}
                  />
                </div>
              );
            },
          },
        ]
      : []),
    // {
    //   title: "Collection Type",
    //   key: "collection_type",
    //   dataIndex: "collection_type",
    //   width: 120,
    //   render: (text) => {
    //     if (text) {
    //       const type = text.toLowerCase();
    //       if (type.includes("new")) {
    //         return <div className="transactionreport_new_type">{text}</div>;
    //       } else if (type.includes("lmj")) {
    //         return <div className="transactionreport_lmj_type">{text}</div>;
    //       } else if (type.includes("cmj")) {
    //         return <div className="transactionreport_cmj_type">{text}</div>;
    //       } else if (type.includes("pmj")) {
    //         return <div className="transactionreport_pmj_type">{text}</div>;
    //       } else {
    //         <p>{text}</p>;
    //       }
    //     } else {
    //       return <p>-</p>;
    //     }
    //   },
    // },
    // {
    //   title: "Student Id",
    //   key: "student_id",
    //   dataIndex: "student_id",
    //   width: 120,
    //   render: (text, record) => {
    //     const user_id = text ? text : record?.cus_name ? record?.cus_name : "-";
    //     return (
    //       <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
    //         <EllipsisTooltip text={user_id} />
    //         {user_id && (
    //           <FaRegEye
    //             size={13}
    //             className="trainers_action_icons"
    //             style={{ cursor: "pointer" }}
    //             onClick={() => {
    //               getParticularCustomerDetails(record?.customer_id, true);
    //             }}
    //           />
    //         )}
    //       </div>
    //     );
    //   },
    // },
    {
      title: "Candidate Name / ID",
      key: "cus_name",
      dataIndex: "cus_name",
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
      title: "Course",
      key: "course_name",
      dataIndex: "course_name",
      width: 120,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Total Fees (With GST)",
      key: "total_course_fees",
      dataIndex: "total_course_fees",
      width: 155,
      render: (text) => {
        return <p>{text ? `₹${Number(text).toLocaleString("en-IN")}` : "-"}</p>;
      },
    },
    {
      title: "Paid Amount",
      key: "paid_amount",
      dataIndex: "paid_amount",
      width: 120,
      render: (text) => {
        return <p>{text ? `₹${Number(text).toLocaleString("en-IN")}` : "-"}</p>;
      },
    },
    {
      title: "Balance",
      key: "balance_due",
      dataIndex: "balance_due",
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
              ? `₹${amount.toLocaleString("en-IN")}`
              : "-"}
          </p>
        );
      },
    },
    {
      title: "Transaction Mode",
      key: "transacted_to",
      dataIndex: "transacted_to",
      width: 135,
      render: (text) => {
        return <EllipsisTooltip text={text ? text : "-"} />;
      },
    },
    {
      title: "Transaction To",
      key: "bank_name",
      dataIndex: "bank_name",
      width: 120,
      render: (text) => {
        return <EllipsisTooltip text={text ? text : "-"} />;
      },
    },
    {
      title: "Payment Status",
      key: "payment_status",
      dataIndex: "payment_status",
      width: 140,
      fixed: "right",
      render: (text, record) => {
        return (
          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
            {text === "Verify Pending" ? (
              <div>
                <Tooltip
                  placement="top"
                  title="Verify the Payment"
                  trigger={["hover", "click"]}
                >
                  <Button
                    className="customers_status_awaitfinance_button"
                    onClick={() => {
                      if (!permissions.includes("Finance Verify")) {
                        console.log("eeeeeeeeeeeeeeeee");
                        CommonMessage("error", "Access Denied");
                        return;
                      }
                      getParticularCustomerDetails(record?.customer_id);
                      setDrawerContentStatus("Finance Verify");
                      setIsStatusUpdateDrawer(true);
                    }}
                  >
                    Payment Verify
                  </Button>
                </Tooltip>
              </div>
            ) : (
              <Tooltip
                placement="top"
                title="Update Payment"
                trigger={["hover", "click"]}
              >
                <Button
                  className="trainers_rejected_button"
                  onClick={() => {
                    getParticularCustomerDetails(record?.customer_id);
                    setDrawerContentStatus("Update Payment");
                    setIsStatusUpdateDrawer(true);
                  }}
                >
                  {text}
                </Button>
              </Tooltip>
            )}
          </div>
        );
      },
    },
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
      page_name: "Received",
      column_names: defaultColumns || columns,
    };
    try {
      await updateTableColumns(payload);
    } catch (error) {
      console.log("update table columns error", error);
    }
  };

  useEffect(() => {
    if (allTableColumns !== null) {
      processTableColumnsData(allTableColumns);
    }
  }, [allTableColumns, paymentType]);

  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    if (convertAsJson?.user_id) {
      setLoginUserId(convertAsJson.user_id);
    }
  }, []);

  const processTableColumnsData = (data) => {
    try {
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

      const filterPage = data.find((f) => f.page_name === "Received");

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

      let filteredBackendColumns = [...(filterPage.column_names || [])];

      const attachRenderFunctions = (cols) => {
        return cols
          .filter((col) => nonChangeColumns.some((c) => c.key === col.key))
          .map((col) => {
            const original = nonChangeColumns.find((c) => c.key === col.key);
            return {
              ...col,
              width: original.width,
              fixed: original.fixed,
              hidden: original.hidden,
              render: original.render,
              sorter: original.sorter,
              sortDirections: original.sortDirections,
            };
          });
      };

      nonChangeColumns.forEach((c) => {
        if (!filteredBackendColumns.some((b) => b.key === c.key)) {
          if (c.key === "total_days_taken") {
            const paidDateIndex = filteredBackendColumns.findIndex(
              (b) => b.key === "paid_date",
            );
            if (paidDateIndex !== -1) {
              filteredBackendColumns.splice(paidDateIndex + 1, 0, {
                ...c,
                isChecked: true,
              });
            } else {
              filteredBackendColumns.push({ ...c, isChecked: true });
            }
          } else {
            filteredBackendColumns.push({ ...c, isChecked: true });
          }
        }
      });

      const allColumns = attachRenderFunctions(filteredBackendColumns);
      const visibleColumns = attachRenderFunctions(
        filteredBackendColumns.filter((col) => col.isChecked),
      );

      setColumns(allColumns);
      setTableColumns(visibleColumns);
    } catch (error) {
      console.log("process table columns error", error);
    }
  };

  useEffect(() => {
    const PreviousYearDec26ToCurrentDate =
      getPreviousYearDec26ToCurrentYearDec25();
    const startDate = filterData?.startDate
      ? new Date(filterData.startDate)
      : PreviousYearDec26ToCurrentDate[0];
    const endDate = filterData?.endDate
      ? new Date(filterData.endDate)
      : PreviousYearDec26ToCurrentDate[1];
    setSelectedDates([startDate, endDate]);
    if (childUsers.length > 0 && !mounted.current) {
      mounted.current = true;
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);
      setSubUsers(downlineUsers);
      getAllDownlineUsersData(convertAsJson?.user_id, true);
    }
  }, [childUsers]);

  useEffect(() => {
    const handleRefreshReceived = () => {
      if (allDownliners.length > 0) {
        fetchReceivedPaymentsData({});
      }
    };
    window.addEventListener("refreshReceived", handleRefreshReceived);
    return () => {
      window.removeEventListener("refreshReceived", handleRefreshReceived);
    };
  }, [
    selectedDates,
    searchValue,
    allDownliners,
    pagination.page,
    pagination.limit,
    paymentType,
  ]);

  const getAllDownlineUsersData = async (user_id, is_initial_call) => {
    try {
      const response = await getAllDownlineUsers(user_id);
      console.log("all downlines response", response);
      const downliners = response?.data?.data || [];
      const downliners_ids = downliners.map((u) => {
        return u.user_id;
      });
      setAllDownliners(downliners_ids);
      setDefaultAllDownliners(downliners_ids);
      const PreviousYearDec26ToCurrentDate =
        getPreviousYearDec26ToCurrentYearDec25();
      const startDate = filterData?.startDate
        ? new Date(filterData.startDate)
        : PreviousYearDec26ToCurrentDate[0];
      const endDate = filterData?.endDate
        ? new Date(filterData.endDate)
        : PreviousYearDec26ToCurrentDate[1];

      if (is_initial_call) {
        getAccountsOverAllCounts(downliners_ids);
      }
      fetchReceivedPaymentsData({
        payment_type: "NEW",
        startDate: startDate,
        endDate: endDate,
        searchvalue: "",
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

  const getAccountsOverAllCounts = async (downliners) => {
    const PreviousYearDec26ToCurrentDate =
      getPreviousYearDec26ToCurrentYearDec25();
    const payload = {
      start_date: PreviousYearDec26ToCurrentDate[0],
      end_date: PreviousYearDec26ToCurrentDate[1],
      user_ids: downliners,
    };
    try {
      const response = await accountsOverallCounts(payload);
      console.log("get accounts overall counts response", response);
      setReceivableCount(response?.data?.pending_fees_total || 0);
      setFeeHistoryCount(response?.data?.fee_history_total || 0);
      setServerCount(response?.data?.server_approved_counts || 0);
      setRefundCount(response?.data?.refund_total || 0);
    } catch (error) {
      console.log("get accounts overall counts error", error);
    }
  };

  const fetchReceivedPaymentsData = (overrides = {}) => {
    getPaymentRecievedData(
      overrides.payment_type !== undefined
        ? overrides.payment_type
        : paymentType,
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.searchvalue !== undefined ? overrides.searchvalue : searchValue,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      overrides.downliners !== undefined ? overrides.downliners : allDownliners,
      overrides.pageNumber !== undefined
        ? overrides.pageNumber
        : pagination?.page || 1,
      overrides.limit !== undefined ? overrides.limit : pagination?.limit || 10,
    );
  };

  const getPaymentRecievedData = async (
    payment_type,
    startDate,
    endDate,
    searchvalue,
    regionId,
    branchId,
    downliners,
    pageNumber,
    limit,
  ) => {
    setLoading(true);

    const from_date = formatToBackendIST(startDate);
    const to_date = formatToBackendIST(endDate);

    const payload = {
      ...(payment_type && { payment_type }),
      start_date: moment(from_date).format("YYYY-MM-DD"),
      end_date: moment(to_date).format("YYYY-MM-DD"),
      ...(searchvalue && { search_filter: searchvalue }),
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      user_ids: downliners,
      page: pageNumber,
      limit: limit,
    };
    try {
      const response = await getPaymentRecievedList(payload);
      console.log("received payments response", response);
      setReceivedPaymentsData(response?.data?.result?.data || []);
      const status_count = response?.data?.result?.status_count || {};
      setStatusCount(status_count);
      setTotalAmountOfReceived(
        response?.data?.result?.total_paid_amount || null,
      );
      const paginations = response?.data?.result?.pagination;
      setReceivedCount(
        Number(status_count?.new_payment) + Number(status_count?.re_payment),
      );
      setPagination({
        page: paginations.page,
        limit: paginations.limit,
        total: paginations.total,
        totalPages: paginations.totalPages,
      });
      setLoading(false);
    } catch (error) {
      setReceivedPaymentsData([]);
      setTotalAmountOfReceived(null);
      setLoading(false);
      console.log("received payments error", error);
    }
  };

  const handlePaginationChange = ({ page, limit }) => {
    fetchReceivedPaymentsData({ pageNumber: page, limit: limit });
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
      fetchReceivedPaymentsData({
        searchvalue: "",
        pageNumber: 1,
        limit: pagination.limit,
      });
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchReceivedPaymentsData({
        searchvalue: input,
        pageNumber: 1,
        limit: pagination.limit,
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
      fetchReceivedPaymentsData({ downliners: downliners_ids, pageNumber: 1 });
    } catch (error) {
      console.log("all downlines error", error);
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

  //get particular customer full details
  const getParticularCustomerDetails = async (
    customer_Id,
    isOpenModal = false,
  ) => {
    setIsStatusUpdateDrawerLoading(true);
    try {
      const response = await getCustomerById(customer_Id);
      console.log("particular customer response", response);
      const customer_details = response?.data?.data;
      setCustomerDetails(customer_details);
      if (isOpenModal) {
        setIsOpenCustomerDetailsModal(true);
      }
    } catch (error) {
      console.log("getcustomer by id error", error);
      setCustomerDetails(null);
    } finally {
      setIsStatusUpdateDrawerLoading(false);
    }
  };

  const handlePreview = async (file) => {
    if (file.url) {
      setPreviewImage(file.url);
      setPreviewOpen(true);
      return;
    }
    setPreviewOpen(true);
    const rawFile = file.originFileObj || file;
    const reader = new FileReader();
    reader.readAsDataURL(rawFile);
    reader.onload = () => {
      const dataUrl = reader.result; // Full base64 data URL like "data:image/jpeg;base64,..."
      console.log("urlllll", dataUrl);
      setPreviewImage(dataUrl); // Show in Modal
      setPreviewOpen(true);
    };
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

  const handleDownload = async () => {
    setDownloadLoading(true);
    const from_date = formatToBackendIST(selectedDates[0]);
    const to_date = formatToBackendIST(selectedDates[1]);

    const payload = {
      start_date: moment(from_date).format("YYYY-MM-DD"),
      end_date: moment(to_date).format("YYYY-MM-DD"),
      ...(searchValue && { search_filter: searchValue }),
      user_ids:
        selectedRegionId || selectedBranchId
          ? defaultAllDownliners
          : allDownliners,
      ...(selectedRegionId && { region_id: selectedRegionId }),
      ...(selectedBranchId && { branch_id: selectedBranchId }),
      ...(paymentType && { payment_type: paymentType }),
    };
    try {
      const response = await getPaymentRecievedList(payload);
      console.log("received payments response", response);
      const download_data = response?.data?.result?.data || [];
      if (download_data.length >= 1) {
        DownloadTableAsCSV(
          download_data,
          nonChangeColumns,
          `${moment(selectedDates[0]).format("DD-MM-YYYY")} to ${moment(
            selectedDates[1],
          ).format("DD-MM-YYYY")} Received Payments.csv`,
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

  const formReset = () => {
    setIsOpenDetailsDrawer(false);
    setCustomerDetails(null);
    setDrawerContentStatus("");
    setIsStatusUpdateDrawer(false);
  };

  const handleRefresh = () => {
    setSearchValue("");
    setSelectedUserId([]);
    prevSelectedUserIdRef.current = "[]";
    setSelectedRegionId(null);
    setBranchOptions([]);
    setSelectedBranchId(null);
    setSubUsers(downlineUsers);
    setPaymentType("NEW");
    const PreviousYearDec26ToCurrentDate =
      getPreviousYearDec26ToCurrentYearDec25();
    setSelectedDates(PreviousYearDec26ToCurrentDate);
    getAllDownlineUsersData(loginUserId);
  };

  useEffect(() => {
    const triggerRefresh = () => handleRefresh();
    window.addEventListener("refreshReceivedTab", triggerRefresh);
    return () =>
      window.removeEventListener("refreshReceivedTab", triggerRefresh);
  });

  return (
    <div>
      <Row
        style={{
          alignItems: "center",
          marginTop: "22px",
        }}
      >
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
            { 3: 18, 2: 20, 1: 16, 0: 12 }[
              (permissions.includes("Region-Wise Filtering") ? 1 : 0) +
                (permissions.includes("Branch-Wise Filtering") ? 1 : 0) +
                (permissions.includes("User-Wise Filtering") ? 1 : 0)
            ]
          }
        >
          <Row gutter={12} align="middle" wrap={false}>
            <Col flex="1 1 0%">
              <div
                className="overallduecustomers_filterContainer"
                style={{ marginBottom: "0px" }}
              >
                {/* Search Input */}
                <CommonOutlinedInput
                  label={"Candidate Search..."}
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
                          fetchReceivedPaymentsData({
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

            {permissions.includes("Region-Wise Filtering") && (
              <Col flex="0.8 1 0%">
                <CommonSelectField
                  height="33px"
                  label="Select Region"
                  labelMarginTop="0px"
                  labelFontSize="11px"
                  options={regionOptions}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSelectedRegionId(value);
                    setSelectedBranchId(null);
                    setSelectedUserId([]);
                    setPagination({
                      page: 1,
                    });
                    fetchReceivedPaymentsData({
                      regionId: value,
                      branchId: null,
                      downliners: defaultAllDownliners,
                      page: 1,
                    });
                    if (value) {
                      getUsersData(value, null);
                      getBranchesData(value);
                    } else {
                      setBranchOptions([]);
                      setSubUsers(downlineUsers);
                    }
                  }}
                  value={selectedRegionId}
                  disableClearable={false}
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
                  options={branchOptions}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSelectedBranchId(value);
                    setSelectedUserId([]);
                    getUsersData(selectedRegionId, value);
                    setPagination({
                      page: 1,
                    });
                    fetchReceivedPaymentsData({
                      branchId: value,
                      downliners: defaultAllDownliners,
                      page: 1,
                    });
                  }}
                  value={selectedBranchId}
                  disableClearable={false}
                  disabled={selectedRegionId == 3 ? true : false}
                />
              </Col>
            )}

            {permissions.includes("User-Wise Filtering") && (
              <Col flex="1 1 0%">
                <CommonMultiSelectField
                  height="34px"
                  label="Select User"
                  labelMarginTop="1px"
                  labelFontSize="11px"
                  width={"100%"}
                  options={subUsers}
                  onChange={handleSelectUser}
                  onBlur={handleSelectUserBlur}
                  value={selectedUserId}
                />
              </Col>
            )}

            <Col flex="1.5 1 0%">
              <div style={{ position: "relative" }}>
                {/* <p className="accounts_datepicket_label">Entry Date</p> */}
                <CommonMuiCustomDatePicker
                  label={"Filter by Payment Entry Date"}
                  width="100%"
                  value={selectedDates}
                  onDateChange={(dates) => {
                    setSelectedDates(dates);
                    setPagination({
                      page: 1,
                    });
                    fetchReceivedPaymentsData({
                      startDate: dates[0],
                      endDate: dates[1],
                      pageNumber: 1,
                    });
                  }}
                />
              </div>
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
            { 3: 6, 2: 4, 1: 8, 0: 12 }[
              (permissions.includes("Region-Wise Filtering") ? 1 : 0) +
                (permissions.includes("Branch-Wise Filtering") ? 1 : 0) +
                (permissions.includes("User-Wise Filtering") ? 1 : 0)
            ]
          }
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "12px",
          }}
        >
          {permissions.includes("Download Customers Data") && (
            <Tooltip placement="top" title="Download">
              <Button
                className="dashboard_download_button"
                onClick={handleDownload}
                disabled={downloadLoading}
              >
                <DownloadOutlined className="download_icon" />
              </Button>
            </Tooltip>
          )}
          <FiFilter
            size={20}
            color="#5b69ca"
            style={{ cursor: "pointer" }}
            onClick={() => {
              setIsOpenFilterDrawer(true);
              //   getTableColumnsData(loginUserId);
            }}
          />
        </Col>
      </Row>

      {permissions.includes("Show Region Summary") ? (
        <>
          <Row style={{ marginBottom: "20px" }}>
            <Col
              span={24}
              style={{ display: "flex", gap: "16px", alignItems: "center" }}
            >
              <Flex
                gap="middle"
                wrap="wrap"
                align="center"
                style={{ marginTop: "18px" }}
              >
                {[
                  {
                    label: "New",
                    value: "NEW",
                    baseColor: "#0f8753",
                    count: statusCount?.new_payment || 0,
                  },
                  {
                    label: "Repayment",
                    value: "REPAYMENT",
                    baseColor: "#ffa502",
                    count: statusCount?.re_payment || 0,
                  },
                  {
                    label: "Rejected",
                    value: "REJECTED",
                    baseColor: "#e11d48",
                    count: statusCount?.rejected || 0,
                  },
                ].map((bucket) => {
                  const isActive = paymentType === bucket.value;
                  const baseColor = bucket.baseColor;
                  return (
                    <div
                      key={bucket.label}
                      onClick={() => {
                        if (paymentType == bucket?.value) {
                          return;
                        }
                        setPaymentType(bucket.value);
                        setPagination({ ...pagination, page: 1 });
                        fetchReceivedPaymentsData({
                          payment_type: bucket.value,
                          pageNumber: 1,
                        });
                      }}
                      className={`leadmanager_bucket ${isActive ? "active" : ""}`}
                      style={{
                        border: `1px solid ${isActive ? baseColor : baseColor + "66"}`,
                        backgroundColor: isActive
                          ? baseColor
                          : baseColor + "15",
                        color: isActive ? "#fff" : baseColor,
                        minWidth: "max-content",
                      }}
                    >
                      {bucket.label}{" "}
                      {bucket.count !== null && `( ${bucket.count} )`}
                    </div>
                  );
                })}
              </Flex>
            </Col>
          </Row>

          <Row style={{ marginTop: "16px", marginBottom: "20px" }}>
            <Col span={12}>
              <div
                className="livelead_today_summary_container"
                style={{ marginTop: "0px" }}
              >
                <p className="livelead_today_label">Region Summary</p>

                <div className="livelead_badge_item online">
                  <div
                    className="livelead_badge_dot"
                    style={{ backgroundColor: "#3c9111" }}
                  />
                  <p className="livelead_badge_text">
                    Hub{" "}
                    <span className="livelead_badge_count">
                      {statusCount?.hub ?? "-"}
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
                      {statusCount?.chennai ?? "-"}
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
                      {statusCount?.bangalore ?? "-"}
                    </span>
                  </p>
                </div>
                {/* <div className="livelead_badge_item total">
            <div
              className="livelead_badge_dot"
              style={{ backgroundColor: "#5b69ca" }}
            />
            <p className="livelead_badge_text">
              Total{" "}
              <span className="livelead_badge_count">
                {allLeadsRegionCounts?.total || 0}
              </span>
            </p>
          </div> */}
              </div>
            </Col>
            <Col
              span={12}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
              }}
            >
              <div
                className="overall_pending_amount_card"
                style={{ padding: "8px 16px" }}
              >
                <span className="overall_pending_amount_label">
                  Total Amount to Be Verified:
                </span>
                <span className="overall_pending_amount_value">
                  ₹{Number(totalAmountOfReceived)?.toLocaleString("en-IN") || 0}
                </span>
              </div>
            </Col>
          </Row>
        </>
      ) : (
        <Row style={{ marginTop: "16px", marginBottom: "20px" }}>
          <Col
            span={12}
            style={{ display: "flex", gap: "16px", alignItems: "center" }}
          >
            <Flex gap="middle" wrap="wrap" align="center">
              {[
                {
                  label: "New",
                  value: "NEW",
                  baseColor: "#0f8753",
                  count: statusCount?.new_payment || 0,
                },
                {
                  label: "Repayment",
                  value: "REPAYMENT",
                  baseColor: "#ffa502",
                  count: statusCount?.re_payment || 0,
                },
                {
                  label: "Rejected",
                  value: "REJECTED",
                  baseColor: "#e11d48",
                  count: statusCount?.rejected || 0,
                },
              ].map((bucket) => {
                const isActive = paymentType === bucket.value;
                const baseColor = bucket.baseColor;
                return (
                  <div
                    key={bucket.label}
                    onClick={() => {
                      if (paymentType == bucket?.value) {
                        return;
                      }
                      setPaymentType(bucket.value);
                      setPagination({ ...pagination, page: 1 });
                      fetchReceivedPaymentsData({
                        payment_type: bucket.value,
                        pageNumber: 1,
                      });
                    }}
                    className={`leadmanager_bucket ${isActive ? "active" : ""}`}
                    style={{
                      border: `1px solid ${isActive ? baseColor : baseColor + "66"}`,
                      backgroundColor: isActive ? baseColor : baseColor + "15",
                      color: isActive ? "#fff" : baseColor,
                      minWidth: "max-content",
                    }}
                  >
                    {bucket.label}{" "}
                    {bucket.count !== null && `( ${bucket.count} )`}
                  </div>
                );
              })}
            </Flex>
          </Col>

          <Col
            span={12}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
            }}
          >
            <div
              className="overall_pending_amount_card"
              style={{ padding: "8px 16px" }}
            >
              <span className="overall_pending_amount_label">
                Total Amount to Be Verified:
              </span>
              <span className="overall_pending_amount_value">
                ₹{Number(totalAmountOfReceived)?.toLocaleString("en-IN") || 0}
              </span>
            </div>
          </Col>
        </Row>
      )}

      <div>
        <CommonTable
          // scroll={{ x: 2350 }}
          scroll={{
            x: tableColumns.reduce(
              (total, col) => total + (col.width || 150),
              0,
            ),
          }}
          columns={tableColumns}
          dataSource={receivedPaymentsData}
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
                  page_name: "Received",
                  column_names: columns,
                };

                try {
                  await updateTableColumns(payload);
                  setTimeout(() => {
                    if (refreshTableColumns) refreshTableColumns();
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
        title="Customer Details"
        open={isOpenDetailsDrawer}
        onClose={formReset}
        width="45%"
        style={{ position: "relative" }}
      >
        {isOpenDetailsDrawer ? (
          <ParticularCustomerDetails customerId={customerDetails?.id} />
        ) : (
          ""
        )}
      </Drawer>
      <Drawer
        title={"Update Status"}
        open={isStatusUpdateDrawer}
        onClose={formReset}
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
                  formReset();
                  fetchReceivedPaymentsData({});
                  window.dispatchEvent(new CustomEvent("refreshReceivables"));
                  window.dispatchEvent(new CustomEvent("refreshFeesHistory"));
                }}
              />
            ) : (
              ""
            )}
          </>
        )}
      </Drawer>
      {/* profile image modal */}
      <Modal
        open={previewOpen}
        title="Preview Profile"
        footer={null}
        onCancel={() => setPreviewOpen(false)}
      >
        <img alt="preview" style={{ width: "100%" }} src={previewImage} />
      </Modal>

      {/* customer details modal */}
      <DraggableStudentModal
        open={isOpenCustomerDetailsModal}
        onClose={() => setIsOpenCustomerDetailsModal(false)}
        customerDetails={customerDetails}
      />
    </div>
  );
}
