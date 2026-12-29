import React, { useEffect, useRef, useState } from "react";
import { Button, Col, Drawer, Grid, Popover, Row, Spin, Tooltip } from "antd";
import { CiSearch } from "react-icons/ci";
import { IoIosClose } from "react-icons/io";
import { IoFilter } from "react-icons/io5";
import { DownloadOutlined, LoadingOutlined } from "@ant-design/icons";
import { FiCopy, FiLink } from "react-icons/fi";
import moment from "moment";
import { useSelector } from "react-redux";
import CommonTable from "../Common/CommonTable";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonSelectField from "../Common/CommonSelectField";
import DownloadTableAsCSV from "../Common/DownloadTableAsCSV";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import CandidateNumberWithWhatsApp from "../Common/CandidateNumberWithWhatsApp";
import { CommonMessage } from "../Common/CommonMessage";
import { getCurrentandPreviousweekDate } from "../Common/Validation";
import {
  getAllBranches,
  getBatchTrack,
  getDirectLeads,
} from "../ApiService/action";
import { TRAINING_MODE_OPTIONS } from "./leadTypeVisuals";
import "./styles.css";

export default function DirectLeads({ refreshToggle }) {
  const regionOptions = useSelector((state) => state.globalregionslist || []);
  const screens = Grid.useBreakpoint();
  const isLargeScreen = Boolean(screens.lg);

  const [selectedDates, setSelectedDates] = useState(() =>
    getCurrentandPreviousweekDate(),
  );
  const [searchValue, setSearchValue] = useState("");
  const [regionId, setRegionId] = useState(null);
  const [branchId, setBranchId] = useState(null);
  const [modeOfClass, setModeOfClass] = useState(null);
  const [batchType, setBatchType] = useState(null);

  const [branchOptions, setBranchOptions] = useState([]);
  const [batchTypeOptions, setBatchTypeOptions] = useState([]);
  const [leadData, setLeadData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [downloadLoader, setDownloadLoader] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [copyBranchId, setCopyBranchId] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const searchTimeoutRef = useRef(null);

  useEffect(() => {
    loadFilterOptions();
  }, []);

  useEffect(() => {
    fetchDirectLeadsData({ pageNumber: 1 });
  }, [refreshToggle]);

  const loadFilterOptions = async () => {
    try {
      const [branchRes, trackRes] = await Promise.allSettled([
        getAllBranches(),
        getBatchTrack(),
      ]);
      if (branchRes.status === "fulfilled") {
        const branches =
          branchRes.value?.data?.result || branchRes.value?.data?.data || [];
        setBranchOptions(branches);
      }
      if (trackRes.status === "fulfilled") {
        setBatchTypeOptions(
          trackRes.value?.data?.data || trackRes.value?.data?.result || [],
        );
      }
    } catch (err) {
      console.error("Error loading direct lead filter options:", err);
    }
  };

  const fetchDirectLeadsData = async (overrides = {}) => {
    const start =
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0];
    const end =
      overrides.endDate !== undefined ? overrides.endDate : selectedDates?.[1];
    const search =
      overrides.search !== undefined ? overrides.search : searchValue;
    const region =
      overrides.regionId !== undefined ? overrides.regionId : regionId;
    const branch =
      overrides.branchId !== undefined ? overrides.branchId : branchId;
    const mode =
      overrides.modeOfClass !== undefined ? overrides.modeOfClass : modeOfClass;
    const bType =
      overrides.batchType !== undefined ? overrides.batchType : batchType;
    const page =
      overrides.pageNumber !== undefined
        ? overrides.pageNumber
        : pagination.page;
    const limit =
      overrides.limit !== undefined ? overrides.limit : pagination.limit;

    setLoading(true);
    try {
      const payload = {
        ...(start && end ? { start_date: start, end_date: end } : {}),
        ...(search && search.trim() ? { search: search.trim() } : {}),
        ...(region ? { region_id: region } : {}),
        ...(branch ? { branch_id: branch } : {}),
        ...(mode ? { mode_of_class: mode } : {}),
        ...(bType ? { batch_type: bType } : {}),
        page,
        limit,
      };
      const res = await getDirectLeads(payload);
      const rows = res?.data?.data?.data || [];
      const pag = res?.data?.data?.pagination || {};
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
    } catch (error) {
      console.error("Failed to fetch direct leads:", error);
      setLeadData([]);
      CommonMessage("error", "Failed to load direct leads");
    } finally {
      setLoading(false);
    }
  };

  const handleCopyFormLink = () => {
    const baseUrl = `${window.location.origin}/direct-lead-form`;
    const url = copyBranchId ? `${baseUrl}/${copyBranchId}` : baseUrl;
    navigator.clipboard
      .writeText(url)
      .then(() => {
        CommonMessage("success", "Direct Lead Form link copied!");
      })
      .catch(() => {
        CommonMessage("error", "Failed to copy link");
      });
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
      width: 155,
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
      width: 190,
      render: (text, record) => (
        <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
          <EllipsisTooltip text={text || "-"} />
          <CandidateNumberWithWhatsApp text={record.phone} />
        </div>
      ),
    },
    {
      title: "Email",
      key: "email",
      dataIndex: "email",
      width: 185,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Course",
      key: "course",
      dataIndex: "course",
      width: 160,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Mode",
      key: "mode_of_class_name",
      dataIndex: "mode_of_class_name",
      width: 110,
      render: (text) => text || "-",
    },
    {
      title: "Branch",
      key: "branch_name",
      dataIndex: "branch_name",
      width: 130,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Region",
      key: "region_name",
      dataIndex: "region_name",
      width: 105,
      render: (text) => text || "-",
    },
    {
      title: "Batch Type",
      key: "batch_type_name",
      dataIndex: "batch_type_name",
      width: 120,
      render: (text) => text || "-",
    },
    {
      title: "Batch Timing",
      key: "batch_timing_name",
      dataIndex: "batch_timing_name",
      width: 130,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "Source",
      key: "how_do_you_know_acte",
      dataIndex: "how_do_you_know_acte",
      width: 145,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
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
      width: 150,
      render: (text) => <EllipsisTooltip text={text || "-"} />,
    },
    {
      title: "In CRM Leads",
      key: "is_lead_alreadyExists",
      dataIndex: "is_lead_alreadyExists",
      width: 110,
      align: "center",
      fixed: "right",
      render: (text) => {
        const isYes = text === "Yes";
        return (
          <span
            className={`directleads_exists_badge ${isYes ? "directleads_exists_badge--yes" : "directleads_exists_badge--no"}`}
          >
            {isYes ? "Yes" : "No"}
          </span>
        );
      },
    },
  ];

  const handleDownload = async () => {
    setDownloadLoader(true);
    try {
      const res = await getDirectLeads({
        ...(selectedDates?.[0] && selectedDates?.[1]
          ? { start_date: selectedDates[0], end_date: selectedDates[1] }
          : {}),
        ...(searchValue.trim() ? { search: searchValue.trim() } : {}),
        ...(regionId ? { region_id: regionId } : {}),
        ...(branchId ? { branch_id: branchId } : {}),
        ...(modeOfClass ? { mode_of_class: modeOfClass } : {}),
        ...(batchType ? { batch_type: batchType } : {}),
        page: 1,
        limit: 1000,
      });
      const rows = res?.data?.data?.data || [];
      if (rows.length === 0) {
        CommonMessage("error", "No data found");
      } else {
        DownloadTableAsCSV(rows, columns, "Direct Leads.csv");
      }
    } catch (err) {
      CommonMessage("error", "Failed to download direct leads");
    } finally {
      setDownloadLoader(false);
    }
  };

  const filteredBranches = regionId
    ? branchOptions.filter((b) => String(b.region_id) === String(regionId))
    : branchOptions;

  return (
    <div>
      <Row style={{ marginTop: "20px" }} align="middle" justify="space-between">
        <Col xs={24} md={16} lg={16}>
          <Row gutter={[12, 12]} align="middle">
            <Col xs={24} sm={12} md={8}>
              <div
                className="overallduecustomers_filterContainer"
                style={{ marginBottom: 0 }}
              >
                <input
                  type="text"
                  placeholder="Search..."
                  className="overallduecustomers_searchinput"
                  value={searchValue}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSearchValue(val);
                    if (searchTimeoutRef.current) {
                      clearTimeout(searchTimeoutRef.current);
                    }
                    searchTimeoutRef.current = setTimeout(() => {
                      fetchDirectLeadsData({ search: val, pageNumber: 1 });
                    }, 400);
                  }}
                />
                {searchValue ? (
                  <div className="overallduecustomers_searchiconContainer">
                    <IoIosClose
                      size={20}
                      color="#333"
                      style={{ cursor: "pointer" }}
                      onClick={() => {
                        setSearchValue("");
                        fetchDirectLeadsData({ search: "", pageNumber: 1 });
                      }}
                    />
                  </div>
                ) : (
                  <div className="overallduecustomers_searchiconContainer">
                    <CiSearch size={18} />
                  </div>
                )}
              </div>
            </Col>

            <Col xs={24} sm={12} md={9}>
              <CommonMuiCustomDatePicker
                label="Filter by Created Date"
                width="100%"
                dateFontSize="12.5px"
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  fetchDirectLeadsData({
                    startDate: dates?.[0],
                    endDate: dates?.[1],
                    pageNumber: 1,
                  });
                }}
              />
            </Col>
          </Row>
        </Col>

        <Col
          xs={24}
          md={8}
          lg={8}
          style={{
            display: "flex",
            justifyContent: isLargeScreen ? "flex-end" : "flex-start",
            alignItems: "center",
            gap: "10px",
            marginTop: isLargeScreen ? 0 : "10px",
          }}
        >
          <Popover
            trigger="click"
            placement="bottomRight"
            content={
              <div style={{ width: "260px", display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ fontSize: "12.5px", fontWeight: 600, color: "#0f172a" }}>
                  Share Direct Lead Form Link
                </div>
                <CommonSelectField
                  label="Select Branch (Optional)"
                  height="34px"
                  labelFontSize="11px"
                  options={branchOptions}
                  value={copyBranchId}
                  onChange={(e) => setCopyBranchId(e.target.value || null)}
                  disableClearable={false}
                />
                <Button
                  type="primary"
                  icon={<FiCopy size={13} />}
                  onClick={handleCopyFormLink}
                  style={{ background: "#5b69ca", borderColor: "#5b69ca" }}
                >
                  Copy Form Link
                </Button>
              </div>
            }
          >
            <Button
              icon={<FiLink size={14} />}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                borderColor: "#cbd5e1",
                color: "#334155",
                fontWeight: 500,
              }}
            >
              Form Link
            </Button>
          </Popover>

          <Tooltip placement="top" title="Filter">
            <Button
              icon={<IoFilter size={16} />}
              onClick={() => setIsFilterOpen(true)}
            />
          </Tooltip>

          <Tooltip placement="top" title="Download">
            <Button
              className="reports_download_button"
              onClick={handleDownload}
              disabled={downloadLoader}
            >
              {downloadLoader ? (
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
        </Col>
      </Row>

      <div style={{ marginTop: "18px" }}>
        <CommonTable
          scroll={{ x: 1650 }}
          columns={columns}
          dataSource={leadData}
          dataPerPage={10}
          checkBox="false"
          loading={loading}
          size="small"
          className="questionupload_table"
          onPaginationChange={({ page, limit }) => {
            fetchDirectLeadsData({ pageNumber: page, limit });
          }}
          limit={pagination.limit}
          page_number={pagination.page}
          totalPageNumber={pagination.total}
        />
      </div>

      <Drawer
        title="Filter Direct Leads"
        open={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        width={340}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          <CommonSelectField
            label="Region"
            options={regionOptions}
            value={regionId}
            onChange={(e) => {
              const val = e.target.value || null;
              setRegionId(val);
              setBranchId(null);
            }}
            disableClearable={false}
          />
          <CommonSelectField
            label="Branch"
            options={filteredBranches}
            value={branchId}
            onChange={(e) => setBranchId(e.target.value || null)}
            disableClearable={false}
          />
          <CommonSelectField
            label="Mode of Class"
            options={TRAINING_MODE_OPTIONS}
            value={modeOfClass}
            onChange={(e) => setModeOfClass(e.target.value || null)}
            disableClearable={false}
          />
          <CommonSelectField
            label="Batch Type"
            options={batchTypeOptions}
            value={batchType}
            onChange={(e) => setBatchType(e.target.value || null)}
            disableClearable={false}
          />
          <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
            <Button
              style={{ flex: 1 }}
              onClick={() => {
                setRegionId(null);
                setBranchId(null);
                setModeOfClass(null);
                setBatchType(null);
                setIsFilterOpen(false);
                fetchDirectLeadsData({
                  regionId: null,
                  branchId: null,
                  modeOfClass: null,
                  batchType: null,
                  pageNumber: 1,
                });
              }}
            >
              Reset
            </Button>
            <Button
              type="primary"
              style={{ flex: 1, background: "#5b69ca", borderColor: "#5b69ca" }}
              onClick={() => {
                setIsFilterOpen(false);
                fetchDirectLeadsData({ pageNumber: 1 });
              }}
            >
              Apply
            </Button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
