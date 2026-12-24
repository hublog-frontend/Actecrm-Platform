import React, { useState, useEffect, useRef } from "react";
import { Row, Col, Tooltip, Button, Table } from "antd";
import CommonSelectField from "../Common/CommonSelectField";
import { DownloadOutlined } from "@ant-design/icons";
import { RedoOutlined } from "@ant-design/icons";
import {
  customizeStartDateAndEndDate,
  getCurrentandPreviousweekDate,
  getLast3Months,
} from "../Common/Validation";
import { useSelector } from "react-redux";
import CommonDoubleMonthPicker from "../Common/CommonDoubleMonthPicker";
import { getUsers, userwiseTransactionReport } from "../ApiService/action";
import CommonTable from "../Common/CommonTable";
import "./styles.css";
import DownloadTableAsCSV from "../Common/DownloadTableAsCSV";
import moment from "moment";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";

export default function UserwiseTransactionReport() {
  const mounted = useRef(false);
  //permissions
  const childUsers = useSelector((state) => state.childusers);

  const [selectedDates, setSelectedDates] = useState([]);
  const [reportData, setReportData] = useState([]);
  const [totalCounts, setTotalCounts] = useState(null);
  const [loginUserId, setLoginUserId] = useState("");
  const [saleUsersData, setSaleUsersData] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 100,
    total: 0,
    totalPages: 0,
  });

  useEffect(() => {
    if (childUsers.length > 0 && !mounted.current) {
      mounted.current = true;
      const DefaultStartDateAndEndDate = getCurrentandPreviousweekDate();
      setSelectedDates(DefaultStartDateAndEndDate);

      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);
      setLoginUserId(convertAsJson?.user_id);
      getAllUsersData();
    }
  }, [childUsers]);

  const getAllUsersData = async () => {
    const payload = {
      page: 1,
      limit: 1000,
    };
    try {
      const response = await getUsers(payload);
      const users_data = response?.data?.data?.data || [];
      const activeSaleUsers = users_data.filter(
        (user) =>
          user.is_active === 1 &&
          user.roles?.some((role) => role.role_name === "Sale"),
      );
      setSaleUsersData(activeSaleUsers);
    } catch (error) {
      setSaleUsersData([]);
      console.log(error);
    } finally {
      const DefaultStartDateAndEndDate = getCurrentandPreviousweekDate();
      getTransactionReportData(
        DefaultStartDateAndEndDate[0],
        DefaultStartDateAndEndDate[1],
        null,
      );
    }
  };

  const getColumns = (data) => {
    if (!data || !data.length) return [];

    const firstRow = data[0];

    return [
      {
        title: "User Name",
        dataIndex: "user_name",
        key: "user_name",
        fixed: "left",
        width: 180,
        render: (text) => {
          return (
            <p style={{ whiteSpace: "nowrap" }}>
              {text === "total" ? "Total" : text}
            </p>
          );
        },
      },
      ...Object.keys(firstRow)
        .filter((key) => key !== "user_name" && key !== "key")
        .map((date) => ({
          title: date == "total" ? "Total" : date,
          dataIndex: date,
          key: date,
          width: date === "total" ? 140 : 110,
          fixed: date == "total" && "right",
          align: "right",
          render: (value, record) => {
            const amount = Number(value || 0).toLocaleString("en-IN");

            // 🔥 Add ₹ only for TOTAL row
            return record.user_name === "total" ? (
              <p
                style={{
                  fontWeight: 600,
                  textAlign: "right",
                  paddingRight: "4px",
                }}
              >
                {"₹" + amount}
              </p>
            ) : (
              <p style={{ textAlign: "right", paddingRight: "4px" }}>
                {amount}
              </p>
            );
          },
        })),
    ];
  };

  const getTransactionReportData = async (startDate, endDate, user_id) => {
    setLoading(true);
    const payload = {
      start_date: startDate,
      end_date: endDate,
      user_ids: user_id,
    };
    try {
      const response = await userwiseTransactionReport(payload);
      console.log("userwise transaction report response", response);
      const apiRows = response?.data?.data || []; // 🔥 IMPORTANT FIX

      const formatted = apiRows
        .filter((row) => row.user_name !== "total")
        .map((row, index) => ({
          key: index,
          ...row,
        }));

      const totalRow = apiRows.find((row) => row.user_name === "total");
      setTotalCounts(totalRow);
      setReportData(formatted);
    } catch (error) {
      setReportData([]);
      setTotalCounts(null);
      console.log("userwise transaction report error", error);
    } finally {
      setLoading(false);
    }
  };

  const columns = getColumns(reportData);

  const handlePaginationChange = ({ page, limit }) => {
    setPagination({
      page: page,
      limit: limit,
    });
  };

  const handleSelectUser = (e) => {
    const value = e.target.value;
    setSelectedUserId(value);
    setPagination({
      page: 1,
      limit: pagination.limit,
    });
    getTransactionReportData(selectedDates[0], selectedDates[1], value);
  };

  const handleRefresh = () => {
    const DefaultStartDateAndEndDate = getCurrentandPreviousweekDate();
    setSelectedDates(DefaultStartDateAndEndDate);
    setPagination({
      page: 1,
      limit: 100,
    });
    getTransactionReportData(
      DefaultStartDateAndEndDate[0],
      DefaultStartDateAndEndDate[1],
      null,
    );
  };

  const renderSummary = () => {
    if (!totalCounts) return null;

    return (
      <Table.Summary fixed="top">
        <Table.Summary.Row className="total-row-bg sticky-header">
          <Table.Summary.Cell index={0} fixed="left">
            <p style={{ fontWeight: 600, paddingLeft: "8px" }}>Total</p>
          </Table.Summary.Cell>
          {columns.slice(1).map((col, index) => {
            const value = totalCounts[col.key] || 0;
            const amount = Number(value).toLocaleString("en-IN");
            return (
              <Table.Summary.Cell
                key={col.key}
                index={index + 1}
                align="right"
                fixed={col.fixed}
              >
                <p
                  style={{
                    fontWeight: 600,
                    textAlign: "right",
                    paddingRight: "4px",
                    fontSize: "12px",
                  }}
                >
                  {"₹" + amount}
                </p>
              </Table.Summary.Cell>
            );
          })}
        </Table.Summary.Row>
      </Table.Summary>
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
            <Col span={16}>
              <CommonMuiCustomDatePicker
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  setPagination({
                    page: 1,
                    limit: pagination.limit,
                  });
                  getTransactionReportData(dates[0], dates[1], selectedUserId);
                }}
              />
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
                const formattedData = [...reportData, totalCounts]
                  .filter(Boolean)
                  .map((row) => ({
                    ...row,
                    user_name:
                      row.user_name === "total" ? "Total" : row.user_name, // Excel-safe
                  }));
                DownloadTableAsCSV(
                  formattedData,
                  columns,
                  `${moment(selectedDates[0]).format("DD-MM-YYYY")} to ${moment(
                    selectedDates[1],
                  ).format("DD-MM-YYYY")} Userwise Transaction Report.csv`,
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
          scroll={{ x: "max-content" }}
          columns={columns}
          dataSource={reportData}
          dataPerPage={10}
          loading={loading}
          checkBox="false"
          size="small"
          className="paymentreport_table"
          onPaginationChange={handlePaginationChange} // callback to fetch new data
          limit={pagination.limit} // page size
          page_number={pagination.page} // current page
          totalPageNumber={pagination.total} // total rows
          rowClassName={(record, index) =>
            record.user_name === "total" ? "total-row-bg" : ""
          }
          summary={renderSummary}
        />
      </div>
    </div>
  );
}
