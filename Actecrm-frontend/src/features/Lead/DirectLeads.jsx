import React, { useEffect, useRef, useState } from "react";
import { Button, Col, Grid, Popover, Row } from "antd";
import { CiSearch } from "react-icons/ci";
import { IoIosClose } from "react-icons/io";
import { FiCheck, FiCopy, FiLink, FiPhoneCall } from "react-icons/fi";
import { HiOutlineBuildingOffice2 } from "react-icons/hi2";
import { InputAdornment } from "@mui/material";
import moment from "moment";
import { useSelector } from "react-redux";
import CommonTable from "../Common/CommonTable";
import RegionBranchSummaryCard from "../Common/RegionBranchSummaryCard";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import CommonSelectField from "../Common/CommonSelectField";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import CandidateNumberWithWhatsApp from "../Common/CandidateNumberWithWhatsApp";
import { CommonMessage } from "../Common/CommonMessage";
import { selectValidator } from "../Common/Validation";
import { getAllBranches, getDirectLeads } from "../ApiService/action";
import "./styles.css";

export default function DirectLeads({ refreshToggle }) {
  const permissions = useSelector((state) => state.userpermissions);
  const screens = Grid.useBreakpoint();
  const isLargeScreen = Boolean(screens.lg);

  const [selectedDates, setSelectedDates] = useState(() => {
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

  useEffect(() => {
    loadBranchOptions();
  }, []);

  useEffect(() => {
    fetchDirectLeadsData({ pageNumber: 1 });
  }, [refreshToggle]);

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
    const start =
      "startDate" in overrides ? overrides.startDate : selectedDates?.[0];
    const end = "endDate" in overrides ? overrides.endDate : selectedDates?.[1];
    const search = "search" in overrides ? overrides.search : searchValue;
    const region = "regionId" in overrides ? overrides.regionId : regionId;
    const branch = "branchId" in overrides ? overrides.branchId : branchId;
    const page =
      "pageNumber" in overrides ? overrides.pageNumber : pagination.page;
    const limit = "limit" in overrides ? overrides.limit : pagination.limit;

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
      width: 185,
      render: (text, record) => {
        const isExisting = record.is_lead_alreadyExists === "Yes";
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
              <span
                className={`directleads_status_tag ${
                  isExisting
                    ? "directleads_status_tag--existing"
                    : "directleads_status_tag--fresh"
                }`}
              >
                {isExisting ? "Existing Lead" : "Fresh Lead"}
              </span>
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
    </div>
  );
}
