import React, { useState, useRef, useEffect, useMemo } from "react";
import {
  Row,
  Col,
  Drawer,
  Progress,
  Modal,
  Tooltip,
  Button,
  Flex,
  Radio,
  Skeleton,
  Grid,
} from "antd";
import { IoIosClose } from "react-icons/io";
import { CiSearch } from "react-icons/ci";
import { RedoOutlined } from "@ant-design/icons";
import { AiOutlineEdit } from "react-icons/ai";
import { RiDeleteBinLine } from "react-icons/ri";
import { IoMdSwap } from "react-icons/io";
import { MdOutlineEmail, MdOutlineLocationOn } from "react-icons/md";
import { FiUsers, FiUser, FiClock, FiCalendar } from "react-icons/fi";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import RegionBranchSummaryCard from "../Common/RegionBranchSummaryCard";
import CommonTable from "../Common/CommonTable";
import "./styles.css";
import {
  deleteBatch,
  getBranches,
  getCustomerBatches,
  getRegions,
  getTrainers,
  swapBatchToGroup,
} from "../ApiService/action";
import AddBatch from "./AddBatch";
import CommonSpinner from "../Common/CommonSpinner";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import { getPreviousYearDec26ToCurrentYearDec25 } from "../Common/Validation";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import moment from "moment";
import UpdateBatchCustomers from "./UpdateBatchCustomers";
import CommonSelectField from "../Common/CommonSelectField";
import CommonCustomerSingleSelectField from "../Common/CommonCustomerSingleSelect";
import { useSelector } from "react-redux";
import CommonDeleteModal from "../Common/CommonDeleteModal";
import { CommonMessage } from "../Common/CommonMessage";

export default function Batches({ mainType }) {
  //search userefs start
  const searchTimeoutRef = useRef(null);
  const abortControllerRef = useRef(null);
  //search userefs end
  //regions
  const regionOptions = useSelector((state) => state.globalregionslist);
  //permissions
  const permissions = useSelector((state) => state.userpermissions);

  // ----------userefs----------------
  const inputRef = useRef();
  const addBatchRef = useRef();
  const updateBatchCustomersRef = useRef();
  // ----------usestates----------------
  const [searchValue, setSearchValue] = useState("");
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [branchOptions, setBranchOptions] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [selectedDates, setSelectedDates] = useState([]);
  const [isOpenAddDrawer, setIsOpenAddDrawer] = useState(false);
  const [isOpenAddBatchComponent, setIsOpenAddBatchComponent] = useState(false);
  const [batchesData, setBatchesData] = useState([]);
  const [editBatchItem, setEditBatchItem] = useState(null);
  const screens = Grid.useBreakpoint();
  const isLargeScreen = Boolean(screens.lg);
  const isVeryLargeScreen = Boolean(screens.xxl);
  const [regionCounts, setRegionCounts] = useState(null);
  const [regionAndBranchWiseCounts, setRegionAndBranchWiseCounts] = useState(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [buttonLoading, setButtonLoading] = useState(false);
  /* ---------------- Trainer STATES ---------------- */
  const [trainersDataList, setTrainersDataList] = useState([]);
  // ✅ IMPORTANT: keep IDs & Objects separately
  const [selectedTrainerId, setSelectedTrainerId] = useState(null);
  const [selectedTrainerIdError, setSelectedTrainerIdError] = useState(null);
  const [selectedTrainerObject, setSelectedTrainerObject] = useState(null);
  const [trainerSearchText, setTrainerSearchText] = useState("");
  /* ---------------- PAGINATION ---------------- */
  const [trainerPage, setTrainerPage] = useState(1);
  const [trainerHasMore, setTrainerHasMore] = useState(true);
  const [trainerSelectloading, setTrainerSelectloading] = useState(false);
  //-----------batch details usestates-------------
  const [isOpenBatchDetailsDrawer, setIsOpenBatchDetailsDrawer] =
    useState(false);
  //modal usestates
  const [isOpenSwapModal, setIsOpenSwapModal] = useState(false);
  const [isOpenDeleteModal, setIsOpenDeleteModal] = useState(false);
  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  //css
  const batchStatusColors = {
    Upcoming: {
      color: "#5b69ca",
      background: "#5b69ca1a",
    },
    Ongoing: {
      color: "#1e90ff",
      background: "#1e8fff11",
    },
    Completed: {
      color: "#3c9111",
      background: "#3c911111",
    },
  };

  useEffect(() => {
    const DefaultStartDateAndEndDate = getPreviousYearDec26ToCurrentYearDec25();
    setSelectedDates(DefaultStartDateAndEndDate);
    fetchBatchesData({
      trainerId: null,
      searchvalue: "",
      regionId: null,
      branchId: null,
      startDate: DefaultStartDateAndEndDate[0],
      endDate: DefaultStartDateAndEndDate[1],
    });
  }, []);

  /* ---------------- FETCH TRAINERS ---------------- */
  const getTrainersData = async (searchvalue, pageNumber = 1) => {
    setTrainerSelectloading(true);
    const payload = {
      status: "Verified",
      keyword: searchvalue,
      page: pageNumber,
      limit: 10,
    };
    try {
      const response = await getTrainers(payload);
      const trainers = response?.data?.data?.trainers || [];
      const pagination = response?.data?.data?.pagination;

      setTrainersDataList((prev) =>
        pageNumber === 1 ? trainers : [...prev, ...trainers],
      );
      setTrainerHasMore(pageNumber < (pagination?.totalPages || 1));
      setTrainerPage(pageNumber);
    } catch (error) {
      setTrainersDataList([]);
      console.log(error);
    } finally {
      setTrainerSelectloading(false);
      setLoading(false);
    }
  };

  const fetchBatchesData = (overrides = {}) => {
    getBatchesData(
      overrides.trainerId !== undefined
        ? overrides.trainerId
        : selectedTrainerId,
      overrides.searchvalue !== undefined ? overrides.searchvalue : searchValue,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
    );
  };

  const getBatchesData = async (
    trainerId,
    customerSearch,
    regionId,
    branchId,
    startDate,
    endDate,
  ) => {
    setLoading(true);
    const payload = {
      type: mainType.toLowerCase(),
      ...(trainerId && { trainer_id: trainerId }),
      ...(customerSearch && { customer_search_filter: customerSearch }),
      ...(permissions.length > 0 &&
      !permissions.includes("View Datas Across All Regions")
        ? {
            region_id: (
              JSON.parse(localStorage.getItem("loginUserDetails") || "{}")
                ?.user_id || ""
            ).startsWith("CHN")
              ? 1
              : (
                    JSON.parse(localStorage.getItem("loginUserDetails") || "{}")
                      ?.user_id || ""
                  ).startsWith("BNG")
                ? 2
                : 3,
          }
        : regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      start_date: startDate,
      end_date: endDate,
    };
    try {
      const response = await getCustomerBatches(payload);
      console.log("get batches response", response);

      const responseData = response?.data?.data?.data || [];
      setBatchesData(responseData);
      setRegionCounts(response?.data?.data?.region_count || null);
      setRegionAndBranchWiseCounts(response?.data?.data?.branch_counts || []);
      setLoading(false);
    } catch (error) {
      setLoading(false);
      setBatchesData([]);
      setRegionAndBranchWiseCounts([]);
      console.log("get batches error", error);
    } finally {
      setLoading(false);
      // getCustomersData(null, 1);
    }
  };

  /* ---------------- SEARCH HANDLER ---------------- */
  const handleTrainerSearch = (value) => {
    setTrainerSearchText(value);
    setTrainerPage(1);
    setTrainerHasMore(true);
    setTrainersDataList([]);
    getTrainersData(value, 1);
  };

  /* ---------------- SELECT HANDLER ---------------- */
  const handleTrainerSelect = (event) => {
    const selectedId = event.target.value;
    if (selectedId) {
      const selectedObj = event.target.object;
      setSelectedTrainerId(selectedId);
      setSelectedTrainerObject(selectedObj);
      setTrainerSearchText(selectedObj?.name || "");
      setPagination({
        page: 1,
      });
      fetchBatchesData({
        trainerId: selectedId,
      });
    } else {
      setSelectedTrainerId(null);
      setSelectedTrainerObject(null);
      setTrainerSearchText("");
      getTrainersData(null, 1);
      fetchBatchesData({
        trainerId: null,
      });
      setPagination({
        page: 1,
      });
    }
  };

  /* ---------------- MERGED OPTIONS ---------------- */
  const mergedTrainersList = useMemo(() => {
    const map = new Map();
    if (selectedTrainerObject) {
      map.set(selectedTrainerObject.id, selectedTrainerObject);
    }
    trainersDataList.forEach((c) => map.set(c.id, c));
    return Array.from(map.values());
  }, [trainersDataList, selectedTrainerObject]);

  /* ---------------- DROPDOWN OPEN ---------------- */
  const handleTrainerDropdownOpen = () => {
    if (trainersDataList.length === 0) {
      getTrainersData(null, 1);
    }
  };

  /* ---------------- INFINITE SCROLL ---------------- */
  const handleTrainerScroll = (e) => {
    const listbox = e.target;
    if (
      listbox.scrollTop + listbox.clientHeight >= listbox.scrollHeight - 5 &&
      trainerHasMore &&
      !trainerSelectloading
    ) {
      getTrainersData(trainerSearchText, trainerPage + 1);
    }
  };

  const formReset = () => {
    setIsOpenAddDrawer(false);
    setIsOpenAddBatchComponent(false);
    setEditBatchItem(null);
    setIsOpenBatchDetailsDrawer(false);
  };

  const handlePaginationChange = ({ page, limit }) => {
    setPagination({
      page: page,
      limit: limit,
    });
  };

  const handleSearch = (e) => {
    const input = e.target.value;
    setSearchValue(input);

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (!input) {
      fetchBatchesData({
        searchvalue: "",
      });
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      fetchBatchesData({
        searchvalue: input,
      });
    }, 400);
  };

  const handleSelectRegionId = (e) => {
    const regionId = e.target.value;
    setSelectedRegionId(regionId);
    getBranchesData(regionId);
    fetchBatchesData({
      regionId: regionId,
      branchId: null,
    });
  };

  const getBranchesData = async (regionid) => {
    console.log("regionid", regionid);
    if (!regionid) {
      setSelectedBranchId(null);
      setBranchOptions([]);
      return;
    }
    try {
      const response = await getBranches({ region_id: regionid });
      const branch_data = response?.data?.result || [];

      if (branch_data.length >= 1) {
        if (regionid == 1 || regionid == 2) {
          const reordered = [
            ...branch_data.filter((b) => b.name !== "Online"),
            ...branch_data.filter((b) => b.name === "Online"),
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
      console.log("branch error", error);
    }
  };

  const handleSwap = async () => {
    console.log(editBatchItem, "editBatchItem");
    // return;
    setButtonLoading(true);
    const payload = {
      batch_id: editBatchItem?.batch_id,
    };
    try {
      await swapBatchToGroup(payload);
      CommonMessage("success", "Moved to Group Successfully");
      setTimeout(() => {
        setIsOpenSwapModal(false);
        setButtonLoading(false);
        fetchBatchesData({});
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
    console.log("editBatchItem", editBatchItem);
    setButtonLoading(true);
    try {
      await deleteBatch(editBatchItem?.batch_id);
      CommonMessage("success", "Batch Deleted Successfully");
      setTimeout(() => {
        setIsOpenDeleteModal(false);
        setButtonLoading(false);
        fetchBatchesData({});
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

  const handleRefresh = () => {
    const DefaultStartDateAndEndDate = getPreviousYearDec26ToCurrentYearDec25();
    setSelectedDates(DefaultStartDateAndEndDate);
    setSelectedTrainerId(null);
    setSelectedTrainerObject(null);
    setTrainerSearchText("");
    setSearchValue("");
    setSelectedRegionId(null);
    setSelectedBranchId(null);
    getTrainersData(null, 1);
    fetchBatchesData({
      trainerId: null,
      searchvalue: "",
      regionId: null,
      branchId: null,
      startDate: DefaultStartDateAndEndDate[0],
      endDate: DefaultStartDateAndEndDate[1],
    });
  };

  const getRegionTheme = (regionName) => {
    switch (regionName?.toLowerCase()) {
      case "hub":
        return { "--region-bg": "#f4fbf0", "--region-color": "#3c9111" };
      case "chennai":
        return { "--region-bg": "#f0f8ff", "--region-color": "#1e90ff" };
      case "bangalore":
        return { "--region-bg": "#f5f3fa", "--region-color": "#5b69ca" };
      default:
        return { "--region-bg": "#f8fafc", "--region-color": "#2563eb" };
    }
  };

  return (
    <div>
      <Row gutter={[12, 10]} justify="space-between" align="middle">
        <Col
          flex={isLargeScreen ? "1 1 0%" : "0 0 100%"}
          style={{ minWidth: 0 }}
        >
          <Row gutter={[10, 10]} align="middle" wrap={!isLargeScreen}>
            {/* Trainer */}
            <Col
              flex={
                isLargeScreen
                  ? isVeryLargeScreen
                    ? "0 1 240px"
                    : "0 1 200px"
                  : "1 1 180px"
              }
              style={{ minWidth: "150px" }}
            >
              <CommonCustomerSingleSelectField
                label="Trainer Search..."
                height="33px"
                labelFontSize="11px"
                labelMarginTop="0px"
                required={false}
                options={mergedTrainersList}
                value={selectedTrainerId}
                inputValue={trainerSearchText}
                onChange={handleTrainerSelect}
                onInputChange={handleTrainerSearch}
                onDropdownOpen={handleTrainerDropdownOpen}
                onDropdownScroll={handleTrainerScroll}
                loading={trainerSelectloading}
                error={selectedTrainerIdError}
                disableClearable={false}
              />
            </Col>

            {/* Candidate Search */}
            <Col
              flex={
                isLargeScreen
                  ? isVeryLargeScreen
                    ? "0 1 240px"
                    : "0 1 200px"
                  : "1 1 180px"
              }
              style={{ minWidth: "150px" }}
            >
              <div
                className="overallduecustomers_filterContainer"
                style={{ marginBottom: "0px" }}
              >
                <CommonOutlinedInput
                  label="Candidate Search..."
                  width="100%"
                  height="33px"
                  labelFontSize="11px"
                  icon={
                    searchValue ? (
                      <div
                        className="users_filter_closeIconContainer"
                        onClick={() => {
                          setSearchValue("");
                          fetchBatchesData({
                            searchvalue: "",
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
                  onChange={handleSearch}
                  value={searchValue}
                />
              </div>
            </Col>

            {/* Date */}
            <Col flex={isVeryLargeScreen ? "0 1 330px" : "0 1 290px"}>
              <CommonMuiCustomDatePicker
                label={"Filter by Created Date"}
                width="100%"
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  setPagination({
                    page: 1,
                  });
                  fetchBatchesData({
                    startDate: dates[0],
                    endDate: dates[1],
                  });
                }}
              />
            </Col>
          </Row>
        </Col>

        {/* Buttons */}
        <Col
          flex={isLargeScreen ? "none" : "0 0 100%"}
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
              setIsOpenAddDrawer(true);
              setIsOpenAddBatchComponent(true);

              setTimeout(() => {
                inputRef.current?.focus();
              }, 0);
            }}
          >
            {`Add ${mainType}`}
          </button>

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

      <RegionBranchSummaryCard
        permissions={permissions}
        regionAndBranchWiseCounts={regionAndBranchWiseCounts}
        selectedRegionId={selectedRegionId}
        selectedBranchId={selectedBranchId}
        style={{ marginTop: "16px", marginBottom: "8px" }}
        onSelectRegion={(nextRegion) => {
          setSelectedRegionId(nextRegion);
          setSelectedBranchId(null);
          getBranchesData(nextRegion);
          fetchBatchesData({
            regionId: nextRegion,
            branchId: null,
          });
        }}
        onSelectBranch={(nextBranch) => {
          setSelectedBranchId(nextBranch);
          fetchBatchesData({
            branchId: nextBranch,
          });
        }}
        onClearFilter={() => {
          setSelectedRegionId(null);
          setSelectedBranchId(null);
          setBranchOptions([]);
          fetchBatchesData({
            regionId: null,
            branchId: null,
          });
        }}
      />

      <div
        className="batches_layout_container"
        style={{ marginTop: "20px", marginBottom: "40px" }}
      >
        {loading ? (
          <div style={{ padding: "24px" }}>
            <Row gutter={[24, 24]}>
              {[1, 2, 3, 4].map((item) => (
                <Col xs={24} sm={12} md={8} lg={6} key={item}>
                  <div
                    style={{
                      background: "#fff",
                      padding: "20px",
                      borderRadius: "12px",
                      border: "1px solid #e2e8f0",
                    }}
                  >
                    <Skeleton active avatar paragraph={{ rows: 3 }} />
                  </div>
                </Col>
              ))}
            </Row>
          </div>
        ) : batchesData && batchesData.length > 0 ? (
          batchesData.map((region) => {
            const totalBatchesInRegion =
              region.branches?.reduce(
                (acc, branch) => acc + (branch.batches?.length || 0),
                0,
              ) || 0;

            return (
              <div
                key={region.region_id}
                className="batch_region_block"
                style={getRegionTheme(region.region_name)}
              >
                <div className="batch_region_header">
                  <h3>{region.region_name} Region</h3>
                  <span className="batch_count_badge">
                    {totalBatchesInRegion} Batches
                  </span>
                </div>

                <div className="batch_branches_container">
                  {region.branches?.map((branch) => (
                    <div
                      key={branch.branch_id}
                      className="batch_branch_section"
                    >
                      <h4 className="batch_branch_title">
                        <MdOutlineLocationOn size={18} color="#f43f5e" />{" "}
                        {branch.branch_name}
                      </h4>
                      <div className="batch_cards_scroll_container">
                        {branch.batches?.map((batch) => (
                          <div
                            className="batch_card_wrapper"
                            key={batch.batch_id}
                            onClick={() => {
                              setEditBatchItem(batch);
                              setIsOpenAddBatchComponent(true);
                              setIsOpenBatchDetailsDrawer(true);
                            }}
                          >
                            <div className="batch_card">
                              <div className="batch_card_header">
                                <span className="batch_card_number">
                                  {mainType === "Batch"
                                    ? batch.batch_number
                                    : batch.group_number}
                                </span>
                                <div
                                  style={{
                                    display: "flex",
                                    // alignItems: "center",
                                    gap: "2px",
                                  }}
                                >
                                  {mainType === "Batch" && (
                                    <Tooltip
                                      placement="top"
                                      title="Move to Group"
                                    >
                                      <IoMdSwap
                                        size={22}
                                        className="batch_card_edit_icon"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setEditBatchItem(batch);
                                          setIsOpenSwapModal(true);
                                        }}
                                      />
                                    </Tooltip>
                                  )}

                                  <AiOutlineEdit
                                    size={22}
                                    className="batch_card_edit_icon"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditBatchItem(batch);
                                      setIsOpenAddBatchComponent(true);
                                      setIsOpenAddDrawer(true);
                                    }}
                                  />
                                  <RiDeleteBinLine
                                    size={22}
                                    className="batch_card_delete_icon"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditBatchItem(batch);
                                      setIsOpenDeleteModal(true);
                                    }}
                                  />
                                </div>
                              </div>
                              <div className="batch_card_body">
                                <div className="batch_card_title">
                                  <EllipsisTooltip text={batch.batch_name} />
                                </div>
                                <div className="batch_card_trainer">
                                  <FiUser className="batch_card_icon" />{" "}
                                  {batch.trainer_name || "No Trainer"}
                                </div>

                                {batch?.batch_start_date && (
                                  <div className="batch_card_time">
                                    <FiCalendar className="batch_card_icon" />
                                    {`${moment(batch.batch_start_date).format("DD/MM/YYYY")} - ${moment(batch.batch_end_date).format("DD/MM/YYYY")}`}
                                  </div>
                                )}

                                {batch?.batch_start_time && (
                                  <div className="batch_card_time">
                                    <FiClock className="batch_card_icon" />
                                    {`${moment(batch.batch_start_time, "HH:mm").format("hh:mm A")} - ${moment(batch.batch_end_time, "HH:mm").format("hh:mm A")}`}
                                  </div>
                                )}
                                {batch?.batch_status && (
                                  <div
                                    className="batch_card_status"
                                    style={{
                                      color:
                                        batchStatusColors[batch.batch_status]
                                          ?.color,
                                      backgroundColor:
                                        batchStatusColors[batch.batch_status]
                                          ?.background,
                                    }}
                                  >
                                    <span
                                      className="status_dot"
                                      style={{
                                        backgroundColor:
                                          batchStatusColors[batch.batch_status]
                                            ?.color,
                                      }}
                                    ></span>{" "}
                                    {batch.batch_status.toUpperCase()}
                                  </div>
                                )}
                              </div>
                              <div
                                className="batch_card_footer"
                                onClick={() => {
                                  setEditBatchItem(batch);
                                  setIsOpenAddBatchComponent(true);
                                  setIsOpenBatchDetailsDrawer(true);
                                }}
                              >
                                <div className="batch_card_students">
                                  <FiUsers className="batch_card_icon" />{" "}
                                  {batch.customers?.length || 0} Students
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        ) : (
          <div
            style={{
              padding: "50px",
              textAlign: "center",
              background: "#fff",
              borderRadius: "8px",
              border: "1px solid #f0f0f0",
            }}
          >
            <p
              style={{ color: "#8c8c8c", margin: 0 }}
            >{`No ${mainType === "Batch" ? "batches" : "groups"} found`}</p>
          </div>
        )}
      </div>

      {/* add batch drawer */}
      <Drawer
        title={editBatchItem ? `Update ${mainType}` : `Add ${mainType}`}
        open={isOpenAddDrawer}
        onClose={formReset}
        width="45%"
        style={{ position: "relative" }}
      >
        {isOpenAddBatchComponent ? (
          <AddBatch
            ref={addBatchRef}
            mainType={mainType}
            editBatchItem={editBatchItem}
            setButtonLoading={setButtonLoading}
            callgetBatchesApi={() => {
              formReset();
              fetchBatchesData({});
            }}
          />
        ) : (
          ""
        )}

        <div className="leadmanager_tablefiler_footer">
          <div className="leadmanager_submitlead_buttoncontainer">
            {buttonLoading ? (
              <button className="users_adddrawer_loadingcreatebutton">
                <CommonSpinner />
              </button>
            ) : (
              <button
                className="users_adddrawer_createbutton"
                onClick={() => addBatchRef.current.handleBatchCreate()}
              >
                {editBatchItem ? "Update" : "Submit"}
              </button>
            )}
          </div>
        </div>
      </Drawer>

      {isOpenAddBatchComponent ? (
        <Drawer
          title={`${mainType} Details`}
          open={isOpenBatchDetailsDrawer}
          onClose={formReset}
          width="50%"
          className="customer_statusupdate_drawer"
          style={{ position: "relative", paddingBottom: 65 }}
        >
          <UpdateBatchCustomers
            ref={updateBatchCustomersRef}
            mainType={mainType}
            editBatchItem={editBatchItem}
            callgetBatchesApi={() => {
              formReset();
              fetchBatchesData({});
            }}
          />
        </Drawer>
      ) : (
        ""
      )}

      {/* swap modal */}
      <Modal
        open={isOpenSwapModal}
        onCancel={() => {
          setIsOpenSwapModal(false);
          setEditBatchItem(null);
        }}
        footer={false}
        width="30%"
        zIndex={1100}
      >
        <p className="customer_classcompletemodal_heading">Are you sure?</p>

        <p className="customer_classcompletemodal_text">
          You Want To Move The Batch{" "}
          <span style={{ fontWeight: 700, color: "#333", fontSize: "14px" }}>
            {`(${
              editBatchItem && editBatchItem.batch_number
                ? editBatchItem.batch_number
                : ""
            })`}
          </span>{" "}
          To Group{" "}
        </p>
        <div className="customer_classcompletemodal_button_container">
          <Button
            className="customer_classcompletemodal_cancelbutton"
            onClick={() => {
              setIsOpenSwapModal(false);
              setEditBatchItem(null);
            }}
          >
            No
          </Button>
          {buttonLoading ? (
            <Button
              type="primary"
              className="customer_classcompletemodal_loading_okbutton"
            >
              <CommonSpinner />
            </Button>
          ) : (
            <Button
              type="primary"
              className="customer_classcompletemodal_okbutton"
              onClick={handleSwap}
            >
              Yes
            </Button>
          )}
        </div>
      </Modal>

      {/* delete modal */}
      <CommonDeleteModal
        open={isOpenDeleteModal}
        onCancel={() => {
          setIsOpenDeleteModal(false);
          setEditBatchItem(null);
        }}
        content={`Are you sure you want to delete the ${mainType} "${mainType === "Batch" ? editBatchItem?.batch_number : editBatchItem?.group_number}"?`}
        loading={buttonLoading}
        onClick={handleDelete}
      />
    </div>
  );
}
