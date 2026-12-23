import React, { useState, useEffect, useRef } from "react";
import { DownloadOutlined } from "@ant-design/icons";
import { Row, Col, Tooltip, Button, Spin } from "antd";
import CommonSelectField from "../Common/CommonSelectField";
import {
  RedoOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import { MdHistory } from "react-icons/md";
import {
  customizeStartDateAndEndDate,
  getLast3Months,
  getThisMonthDateRange,
} from "../Common/Validation";
import { useSelector } from "react-redux";
import CommonDoubleMonthPicker from "../Common/CommonDoubleMonthPicker";
import {
  getMonthwiseTotalCollectionReport,
  getUsers,
  userwisePerformanceReports,
} from "../ApiService/action";
import CommonTable from "../Common/CommonTable";
import "./styles.css";
import DownloadTableAsCSV from "../Common/DownloadTableAsCSV";
import moment from "moment";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import OverflowTooltip from "../Common/OverflowTooltip";

export default function UserwisePerformanceReport() {
  const mounted = useRef(false);
  //permissions
  const childUsers = useSelector((state) => state.childusers);
  const downlineUsers = useSelector((state) => state.downlineusers);

  const [selectedDates, setSelectedDates] = useState([]);
  const [viewType, setViewType] = useState("month");
  const viewTypeOptions = [
    { id: "month", name: "Monthwise" },
    { id: "date", name: "Datewise" },
  ];
  const [startDateAndEndDate, setStartDateAndEndDate] = useState([]);
  const [reportData, setReportData] = useState([]);
  const [totalCounts, setTotalCounts] = useState(null);
  const [collectionHistory, setCollectionHistory] = useState([]);
  const [defaultUserId, setDefaultUserId] = useState("");
  const [collectionLoading, setCollectionLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  //executive filter
  const [subUsers, setSubUsers] = useState([]);
  const [saleUsersData, setSaleUsersData] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 500,
    total: 0,
    totalPages: 0,
  });

  const getPercentageColor = (val) => {
    if (val <= 25)
      return "#E53935"; // red
    else if (val <= 50)
      return "#FB8C00"; // orange
    else if (val <= 75)
      return "#00ACC1"; // teal green
    else if (val <= 99)
      return "#A2C148"; // lime-green
    else if (val <= 125)
      return "#2E7D32"; // dark green
    else return "#ffbf00"; // gold
  };

  const columns = [
    {
      title: "User Name",
      key: "user_name",
      dataIndex: "user_name",
      width: 95,
      fixed: "left",
      render: (text, row) => ({
        // children: <p> {`${row.view_user_id} - ${text}`}</p>,
        children: (
          <OverflowTooltip
            title={`${row.view_user_id} - ${text}`}
            children={row.view_user_id}
          />
        ),
        props: {
          rowSpan: row.branchRowSpan,
        },
      }),
    },
    {
      title: viewType === "month" ? "Month" : "Date",
      key: "label",
      dataIndex: "label",
      width: 180,
      fixed: "left",
      render: (value) => {
        if (viewType === "month") {
          return value;
        }

        return moment(value).format("DD/MM/YYYY dddd");
      },
    },
    {
      title: "Total Leads",
      key: "total_leads",
      dataIndex: "total_leads",
      width: 120,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: (
        <Tooltip
          title="Leads that became customers (conversion can happen anytime)."
          placement="bottom"
          getPopupContainer={() => document.body}
        >
          <span
            style={{
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            Converted Customers
            <InfoCircleOutlined style={{ fontSize: "12px", color: "#666" }} />
          </span>
        </Tooltip>
      ),
      key: "customer_count",
      dataIndex: "customer_count",
      width: 190,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: "Convertion Rate%",
      key: "lead_to_customer_percentage",
      dataIndex: "lead_to_customer_percentage",
      width: 140,
      render: (text) => {
        return <p style={{ fontWeight: 600 }}>{`${text}%`}</p>;
      },
    },
    {
      title: (
        <Tooltip
          title="Customers who joined during this month."
          placement="bottom"
          getPopupContainer={() => document.body}
        >
          <span
            style={{
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: "4px",
            }}
          >
            Joined Customers
            <InfoCircleOutlined style={{ fontSize: "12px", color: "#666" }} />
          </span>
        </Tooltip>
      ),
      key: "joined_customers",
      dataIndex: "joined_customers",
      width: 160,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: "Total Followup",
      key: "lead_followup_count",
      dataIndex: "lead_followup_count",
      width: 130,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: "Followup Handled",
      key: "followup_handled",
      dataIndex: "followup_handled",
      width: 150,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: "Followup Un-Handled",
      key: "followup_unhandled",
      dataIndex: "followup_unhandled",
      width: 180,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: "Target",
      key: "target_value",
      dataIndex: "target_value",
      width: 130,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: "Sale Volume",
      key: "sale_volume",
      dataIndex: "sale_volume",
      width: 140,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: "Total Collection",
      key: "total_collection",
      dataIndex: "total_collection",
      width: 140,
      render: (text, record) => {
        return (
          <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
            <p>{Number(text).toLocaleString("en-IN")}</p>
            {text == 0 ? (
              ""
            ) : (
              <Tooltip
                placement="bottomLeft"
                color="#fff"
                trigger={["click"]}
                getPopupContainer={() => document.body}
                title={
                  <>
                    {collectionLoading ? (
                      <div className="reports_collection_tooltip_container">
                        <Spin size="small" />
                      </div>
                    ) : (
                      <div
                        style={{
                          maxHeight: "140px",
                          overflowY: "auto",
                          whiteSpace: "pre-line",
                          lineHeight: "26px",
                        }}
                      >
                        {collectionHistory.map((item, index) => {
                          return (
                            <p className="reports_collection_tooltip_text">
                              {index + 1}. {item.month_name} -{" "}
                              <span style={{ fontWeight: 600 }}>
                                ₹
                                {Number(item.collection).toLocaleString(
                                  "en-IN",
                                )}
                              </span>
                            </p>
                          );
                        })}
                      </div>
                    )}
                  </>
                }
              >
                <MdHistory
                  size={18}
                  style={{ cursor: "pointer" }}
                  onClick={() => {
                    const [monthName, year] = record.label.split(" ");
                    const selectedMonth = moment(
                      `${monthName} ${year}`,
                      "MMMM YYYY",
                    );
                    // Start date: 25th of previous month
                    const startDate = selectedMonth
                      .clone()
                      .subtract(1, "month")
                      .date(26)
                      .format("YYYY-MM-DD");

                    // End date: 25th of selected month
                    const endDate = selectedMonth
                      .clone()
                      .date(25)
                      .format("YYYY-MM-DD");

                    console.log("s", startDate, "e", endDate);
                    getMonthwiseTotalCollectionData(
                      record.user_id,
                      startDate,
                      endDate,
                    );
                  }}
                />
              </Tooltip>
            )}
          </div>
        );
      },
    },
    {
      title: "Pending",
      key: "pending",
      dataIndex: "pending",
      width: 130,
      render: (text) => {
        return <p>{Number(text).toLocaleString("en-IN")}</p>;
      },
    },
    {
      title: "Followup Efficiency%",
      key: "followup_handled_percentage",
      dataIndex: "followup_handled_percentage",
      width: 160,
      fixed: "right",
      render: (text) => {
        return <p style={{ fontWeight: 600 }}>{`${text}%`}</p>;
      },
    },
    {
      title: "Target%",
      key: "percentage",
      dataIndex: "percentage",
      width: 110,
      fixed: "right",
      render: (text) => {
        return (
          <p
            style={{ fontWeight: 600, color: getPercentageColor(text) }}
          >{`${text}%`}</p>
        );
      },
    },
  ];

  const getRowClassName = (record) => {
    return record.groupIndex % 2 === 0 ? "branch-even" : "branch-odd";
  };

  const prepareTableData = (data) => {
    const branchCount = {};
    const branchIndexMap = {};
    let currentGroupIndex = 0;

    // Count rows per branch
    data.forEach((item) => {
      branchCount[item.user_id] = (branchCount[item.user_id] || 0) + 1;
    });

    const branchRendered = {};

    return data.map((item) => {
      // Assign fixed group index per branch
      if (branchIndexMap[item.user_id] === undefined) {
        branchIndexMap[item.user_id] = currentGroupIndex++;
      }

      const isFirstRow = !branchRendered[item.user_id];

      if (isFirstRow) {
        branchRendered[item.user_id] = true;
      }

      return {
        ...item,
        groupIndex: branchIndexMap[item.user_id],
        branchRowSpan: isFirstRow ? branchCount[item.user_id] : 0,
      };
    });
  };

  useEffect(() => {
    if (childUsers.length > 0 && !mounted.current) {
      mounted.current = true;
      setSubUsers(downlineUsers);
      console.log("downlineUsers", downlineUsers);

      const getLast3MonthDates = getLast3Months();
      setSelectedDates(getLast3MonthDates);
      getAllUsersData();
    }
  }, [childUsers]);

  const getAllUsersData = async () => {
    const payload = {
      page: 1,
      limit: 1000,
    };
    let activeSaleUsers;
    try {
      const response = await getUsers(payload);
      const users_data = response?.data?.data?.data || [];
      activeSaleUsers = users_data.filter(
        (user) =>
          user.is_active === 1 &&
          user.roles?.some((role) => role.role_name === "Sale"),
      );
      setSaleUsersData(activeSaleUsers);
      setSelectedUserId(activeSaleUsers[0]?.user_id);
    } catch (error) {
      setSaleUsersData([]);
      console.log(error);
    } finally {
      const getLast3MonthDates = getLast3Months();
      setSelectedDates(getLast3MonthDates);
      const customizeDate = customizeStartDateAndEndDate(getLast3MonthDates);
      setStartDateAndEndDate(customizeDate);
      console.log("startAndEndDate", customizeDate);
      setSelectedUserId(activeSaleUsers[0]?.user_id);
      setDefaultUserId(activeSaleUsers[0]?.user_id);
      getUsersWiseLeadsReportData(
        customizeDate[0],
        customizeDate[1],
        activeSaleUsers[0]?.user_id,
        "month",
      );
    }
  };

  const getUsersWiseLeadsReportData = async (
    startDate,
    endDate,
    downliners,
    view_type,
  ) => {
    setLoading(true);
    const payload = {
      user_ids: downliners,
      start_date: startDate,
      end_date: endDate,
      type: view_type,
    };
    try {
      const response = await userwisePerformanceReports(payload);
      console.log("userwise leads report response", response);
      const data = response?.data?.data || [];
      if (data.length >= 1) {
        const tableData = prepareTableData(data);
        setReportData(tableData);
      } else {
        setReportData([]);
      }
    } catch (error) {
      setReportData([]);
      setTotalCounts(null);
      console.log("userwise leads report error", error);
    } finally {
      setLoading(false);
    }
  };

  const handlePaginationChange = ({ page, limit }) => {
    setPagination({
      page: page,
      limit: limit,
    });
  };

  const handleSelectUser = async (e) => {
    const value = e.target.value;
    setSelectedUserId(value);
    getUsersWiseLeadsReportData(
      viewType == "month" ? startDateAndEndDate[0] : selectedDates[0],
      viewType == "month" ? startDateAndEndDate[1] : selectedDates[1],
      value?.length ? value : null,
      viewType,
    );
  };

  const getMonthwiseTotalCollectionData = async (
    userId,
    startDate,
    endDate,
  ) => {
    setCollectionLoading(true);
    const payload = {
      user_ids: [userId],
      start_date: startDate,
      end_date: endDate,
    };
    try {
      const response = await getMonthwiseTotalCollectionReport(payload);
      console.log("collection report response", response);
      setCollectionHistory(response?.data?.data || []);
      setTimeout(() => {
        setCollectionLoading(false);
      }, 300);
    } catch (error) {
      setCollectionLoading(false);
      setCollectionHistory([]);
      console.log("collection report error", error);
    }
  };

  const handleRefresh = () => {
    const getLast3MonthDates = getLast3Months();
    setSelectedDates(getLast3MonthDates);
    const customizeDate = customizeStartDateAndEndDate(getLast3MonthDates);
    setStartDateAndEndDate(customizeDate);
    setSelectedUserId([defaultUserId]);
    setViewType("month");
    setPagination({
      page: 1,
      limit: 500,
    });
    getUsersWiseLeadsReportData(
      startDateAndEndDate[0],
      startDateAndEndDate[1],
      [defaultUserId],
      "month",
    );
  };

  return (
    <div>
      <Row>
        <Col xs={24} sm={24} md={24} lg={17}>
          <Row gutter={16}>
            <Col span={7}>
              <CommonMultiSelectField
                height="35px"
                label="Select User"
                labelMarginTop="0px"
                labelFontSize="13px"
                options={saleUsersData}
                onChange={handleSelectUser}
                value={selectedUserId}
              />
            </Col>
            <Col span={6}>
              <CommonSelectField
                height="35px"
                label="View Type"
                labelMarginTop="0px"
                labelFontSize="13px"
                options={viewTypeOptions}
                onChange={(e) => {
                  const type = e.target.value;
                  setViewType(type);
                  if (type == "month") {
                    const getLast3MonthDates = getLast3Months();
                    setSelectedDates(getLast3MonthDates);
                    const customizeDate =
                      customizeStartDateAndEndDate(getLast3MonthDates);
                    setStartDateAndEndDate(customizeDate);
                    getUsersWiseLeadsReportData(
                      customizeDate[0],
                      customizeDate[1],
                      selectedUserId,
                      type,
                    );
                  } else {
                    const thisMonthDateRange = getThisMonthDateRange();
                    setSelectedDates(thisMonthDateRange);
                    getUsersWiseLeadsReportData(
                      thisMonthDateRange[0],
                      thisMonthDateRange[1],
                      selectedUserId,
                      type,
                    );
                  }
                }}
                value={viewType}
              />
            </Col>
            <Col span={11}>
              {viewType == "month" ? (
                <CommonDoubleMonthPicker
                  label="Select Months"
                  value={selectedDates}
                  onChange={(dates, strings) => {
                    console.log(strings);
                    setSelectedDates([
                      dates[0].format("YYYY-MM"),
                      dates[1].format("YYYY-MM"),
                    ]);
                    const customizeDate = customizeStartDateAndEndDate(dates);
                    setStartDateAndEndDate(customizeDate);
                    setPagination({
                      page: 1,
                      limit: pagination.limit,
                    });
                    getUsersWiseLeadsReportData(
                      customizeDate[0],
                      customizeDate[1],
                      selectedUserId,
                      viewType,
                    );
                  }}
                />
              ) : (
                <CommonMuiCustomDatePicker
                  value={selectedDates}
                  onDateChange={(dates) => {
                    setSelectedDates(dates);
                    setPagination({
                      page: 1,
                      limit: pagination.limit,
                    });
                    getUsersWiseLeadsReportData(
                      dates[0],
                      dates[1],
                      selectedUserId,
                      viewType,
                    );
                  }}
                />
              )}
            </Col>
          </Row>
        </Col>
        <Col
          xs={24}
          sm={24}
          md={24}
          lg={7}
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "14px",
          }}
        >
          <Tooltip placement="top" title="Download">
            <Button
              className="reports_download_button"
              onClick={() => {
                DownloadTableAsCSV(
                  reportData,
                  columns,
                  `${moment(startDateAndEndDate[0]).format(
                    "DD MMMM YYYY",
                  )} to ${moment(startDateAndEndDate[1]).format(
                    "DD MMMM YYYY",
                  )} Userwise Performance.csv`,
                );
              }}
            >
              <DownloadOutlined size={10} className="download_icon" />
            </Button>
          </Tooltip>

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

      <div style={{ marginTop: "30px" }}>
        <CommonTable
          scroll={{ x: 1300 }}
          columns={columns}
          dataSource={reportData}
          dataPerPage={10}
          loading={loading}
          checkBox="false"
          size="small"
          className="questionupload_table"
          rowClassName={getRowClassName}
          onPaginationChange={handlePaginationChange} // callback to fetch new data
          limit={pagination.limit} // page size
          page_number={pagination.page} // current page
          totalPageNumber={pagination.total} // total rows
        />
      </div>
    </div>
  );
}
