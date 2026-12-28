import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./styles.css";
import Leads from "./Leads";
import { Button, Tooltip } from "antd";
import { RedoOutlined } from "@ant-design/icons";
import { enrichLeadTypesWithIcons } from "./leadTypeVisuals";
import {
  getAllAreas,
  getLiveLeadCountOnly,
  getLeadType,
  getRegions,
  getTechnologies,
  getLeadStatus,
  assignLiveLead,
  getAllBranches,
  getUsers,
} from "../ApiService/action";
import { useDispatch, useSelector } from "react-redux";
import {
  storeAreaList,
  storeAssignLeadFilterValues,
  storeCourseList,
  storeFollowUpFilterValues,
  storeJunkLeadFilterValues,
  storeLeadFilterValues,
  storeLeadManagerActivePage,
  storeLiveLeadFilterType,
  storeLiveLeadSearchValue,
  storeLiveLeadSelectedDates,
} from "../Redux/Slice";
import LiveLead from "./LiveLeads";
import AssignLeads from "./AssignLeads";
import AddNewLead from "./AddNewLead";
import moment from "moment";
import ScrollableTabContainer from "../Common/ScrollableTabContainer";

export default function LeadManager() {
  const mounted = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const childUsers = useSelector((state) => state.childusers);
  const liveLeadSelecteDates = useSelector(
    (state) => state.liveleadselecteddates,
  );

  const [activePage, setActivePage] = useState("add_lead");
  const [pickLeadItem, setPickLeadItem] = useState(null);
  const [editLeadItem, setEditLeadItem] = useState(null);
  const [isReAssignLead, setIsReAssignLead] = useState(false);
  const [pickedFromLiveLeads, setPickedFromLiveLeads] = useState(false);
  const [allUsersList, setAllUsersList] = useState([]);

  const releaseLead = async (lead_id) => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    const payload = {
      user_id: convertAsJson?.user_id,
      lead_id: lead_id,
      is_assigned: false,
      is_converted: false,
    };
    try {
      await assignLiveLead(payload);
      window.dispatchEvent(new Event("refreshLiveLeads"));
    } catch (error) {
      console.log("assign live lead error", error);
    }
  };

  const pickLeadItemRef = useRef(null);

  useEffect(() => {
    pickLeadItemRef.current = pickLeadItem;
  }, [pickLeadItem]);

  useEffect(() => {
    if (activePage !== "add_lead") {
      if (pickLeadItem) {
        if (!pickLeadItem.is_assign_lead) {
          releaseLead(pickLeadItem.id);
        }
        setPickLeadItem(null);
      }
      if (editLeadItem) {
        setEditLeadItem(null);
        setIsReAssignLead(false);
      }
    }
  }, [activePage, pickLeadItem, editLeadItem]);

  useEffect(() => {
    return () => {
      if (pickLeadItemRef.current && !pickLeadItemRef.current.is_assign_lead) {
        releaseLead(pickLeadItemRef.current.id);
      }
    };
  }, []);

  const [triggerApi, setTriggerApi] = useState(true);
  const [bucketCounts, setBucketCounts] = useState({
    all: 0,
    valid_leads: 0,
    eligible_leads: 0,
    interested_leads: 0,
    joinings: 0,
    open_leads: 0,
  });
  const [liveLeadCount, setLiveLeadCount] = useState(0);
  const [assignLeadCount, setAssignLeadCount] = useState(0);
  const [assignedPendingCount, setAssignedPendingCount] = useState(0);
  const [leadCountLoading, setLeadCountLoading] = useState(true);

  const [leadTypeOptions, setLeadTypeOptions] = useState([]);
  const [allBranchesData, setAllBranchesData] = useState([]);
  const [leadStatusOptions, setLeadStatusOptions] = useState([]);
  //quality tab section
  const [refreshToggle, setRefreshToggle] = useState(false);
  const [isReduxReset, setIsReduxReset] = useState(false);
  //permissions
  const permissions = useSelector((state) => state.userpermissions);

  // Track whether each tab has been opened at least once
  const [loadedTabs, setLoadedTabs] = useState({
    followup: false,
    leads: true,
    live_leads: false,
    junk: false,
    assign_leads: true,
    add_lead: true,
  });

  // For forcing remount
  const [tabKeys, setTabKeys] = useState({
    followup: 0,
    leads: 0,
    live_leads: 0,
    junk: 0,
    assign_leads: 0,
    add_lead: 0,
  });

  // const [userTableLoading, setUserTableLoading] = useState(true);
  const prevActivePageRef = useRef("all_leads");

  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    console.log("locationnnnn", location);
    if (childUsers.length > 0 && !mounted.current && permissions.length >= 1) {
      if (!permissions.includes("Lead Manager Page")) {
        navigate("/dashboard");
        return;
      }
      mounted.current = true;
      if (location) {
        if (location?.state == "open live_leads") {
          navigate("/live-leads", { replace: true });
          return;
        }
      }
      // const DefaultStartDateAndEndDate = getCurrentandPreviousweekDate();
      const today = new Date();
      const todayFormatted = moment(today).format("YYYY-MM-DD");

      dispatch(storeLiveLeadFilterType(1));
      dispatch(storeLiveLeadSelectedDates([todayFormatted, todayFormatted]));
      dispatch(storeLiveLeadSearchValue(null));
      dispatch(
        storeFollowUpFilterValues({
          searchValue: null,
          filterType: 1,
          start_date: todayFormatted,
          end_date: todayFormatted,
          user_id: null,
          status_id: null,
          pageNumber: 1,
          pageLimit: 10,
        }),
      );
      dispatch(
        storeLeadFilterValues({
          searchValue: null,
          filterType: 1,
          start_date: todayFormatted,
          end_date: todayFormatted,
          user_id: null,
          mode_of_training: null,
          lead_source: null,
          lead_sub_source: null,
          origin: null,
          lead_status_id: null,
          bucket: "all",
          call_getraapi: true,
          pageNumber: 1,
          pageLimit: 10,
        }),
      );
      dispatch(
        storeAssignLeadFilterValues({
          searchValue: null,
          filterType: 1,
          start_date: todayFormatted,
          end_date: todayFormatted,
          pageNumber: 1,
          pageLimit: 10,
        }),
      );
      dispatch(
        storeJunkLeadFilterValues({
          searchValue: null,
          filterType: 1,
          start_date: todayFormatted,
          end_date: todayFormatted,
          pageNumber: 1,
          pageLimit: 10,
        }),
      );
      setIsReduxReset(true);
      getLiveLeadCountOnlyData();
    }
  }, [childUsers, permissions, location.state]);

  useEffect(() => {
    const hasAddLeadPerm = permissions.includes("Add Lead Button");

    if (location?.state === "open live_leads") {
      navigate("/live-leads", { replace: true });
      return;
    } else if (location?.state?.pickLeadItem) {
      if (hasAddLeadPerm) {
        setPickLeadItem(location.state.pickLeadItem);
        setPickedFromLiveLeads(true);
        handleTabClick("add_lead");
      } else {
        handleTabClick("all_leads");
      }
    } else if (location?.state === "open leads") {
      handleTabClick("all_leads");
    } else if (location?.state?.editItem) {
      if (hasAddLeadPerm) {
        setEditLeadItem(location.state.editItem);
        setIsReAssignLead(location.state.isReAssign);
        handleTabClick("add_lead");
      } else {
        handleTabClick("all_leads");
      }
    } else {
      if (
        activePage !== "add_lead" &&
        activePage !== "direct" &&
        activePage !== "assign_leads" &&
        activePage !== "junk" &&
        ![
          "all_leads",
          "valid_leads",
          "eligible_leads",
          "interested_leads",
          "followup_leads",
          "joinings",
          "open_leads",
        ].includes(activePage)
      ) {
        handleTabClick(hasAddLeadPerm ? "add_lead" : "all_leads");
      } else if (!hasAddLeadPerm && activePage === "add_lead") {
        handleTabClick("all_leads");
      }
    }
  }, [location.state, permissions]);

  const isFetchingLiveLead = useRef(false);
  const liveLeadTimeout = useRef(null);

  useEffect(() => {
    const handleSocketRefresh = () => {
      // debounce logic
      if (activePage === "live_leads") return;

      if (liveLeadTimeout.current) {
        clearTimeout(liveLeadTimeout.current);
      }

      liveLeadTimeout.current = setTimeout(() => {
        getLiveLeadCountData();
      }, 500); // adjust delay if needed
    };

    window.addEventListener("refreshLiveLeads", handleSocketRefresh);
    window.addEventListener("socket_notification", handleSocketRefresh);

    return () => {
      window.removeEventListener("refreshLiveLeads", handleSocketRefresh);
      window.removeEventListener("socket_notification", handleSocketRefresh);

      if (liveLeadTimeout.current) {
        clearTimeout(liveLeadTimeout.current);
      }
    };
  }, [activePage]); // 👈 important dependency

  const getLiveLeadCountOnlyData = async () => {
    try {
      const response = await getLiveLeadCountOnly();
      console.log("live lead count response", response);
      const countDetails = response?.data?.data;
      setLiveLeadCount(countDetails.web_lead_count);
    } catch (error) {
      console.log("live lead count error", error);
    } finally {
      loadInitialData();
    }
  };

  const getLiveLeadCountData = async () => {
    // prevent multiple parallel API calls
    if (isFetchingLiveLead.current) return;

    isFetchingLiveLead.current = true;

    try {
      const response = await getLiveLeadCountOnly();

      const countDetails = response?.data?.data;
      setLiveLeadCount(countDetails?.web_lead_count || 0);
    } catch (error) {
      console.log("live lead count error", error);
    } finally {
      isFetchingLiveLead.current = false;
    }
  };

  const loadInitialData = async () => {
    try {
      const [branchesRes, leadTypeRes, courseRes, areaRes, leadStatusRes] =
        await Promise.allSettled([
          getAllBranches(),
          getLeadType(),
          getTechnologies(),
          getAllAreas(),
          getLeadStatus(),
        ]);

      // Branches
      const branchData = branchesRes?.value?.data?.result || [];

      const branchOrder = [
        "BDC",
        "Velachery",
        "Anna Nagar",
        "OMR",
        "Porur",
        "Thambaram",
        "Electronic city",
        "BTM Layout",
        "Rajaji Nagar",
        "Marathahalli",
        "Maraimalai Nagar",
        "Hebbal",
      ];

      const sortedBranches = [...branchData].sort(
        (a, b) => branchOrder.indexOf(a.name) - branchOrder.indexOf(b.name),
      );

      setAllBranchesData(sortedBranches);

      // Lead Types
      const leadTypes = leadTypeRes?.value?.data?.result || [];

      const updatedLeadTypes = enrichLeadTypesWithIcons(leadTypes).map(
        (item) => ({
          ...item,
          is_active:
            item.name === "Whatsapp"
              ? permissions.includes("Whatsapp Lead Source")
                ? 1
                : 0
              : 1,
        }),
      );

      setLeadTypeOptions(updatedLeadTypes);
      // Courses
      dispatch(storeCourseList(courseRes?.value?.data?.data || []));

      // Areas
      dispatch(storeAreaList(areaRes?.value?.data?.data || []));

      // Lead Status
      setLeadStatusOptions(
        leadStatusRes?.value?.data?.data ||
          leadStatusRes?.value?.data?.result ||
          [],
      );
    } catch (error) {
      console.error("Error loading initial data:", error);

      // Reset states on failure
      setAllBranchesData([]);
      setLeadTypeOptions([]);
      dispatch(storeCourseList([]));
      dispatch(storeAreaList([]));
      setLeadStatusOptions([]);
    }
  };

  const getUsersData = async () => {
    const payload = {
      page: 1,
      limit: 1000,
    };
    try {
      const response = await getUsers(payload);
      console.log("users response", response);
      setAllUsersList(response?.data?.data?.data || []);
    } catch (error) {
      setAllUsersList([]);
      console.log("get all users error", error);
    }
  };

  const handleTabClick = (tab) => {
    if (tab !== "add_lead") {
      prevActivePageRef.current = tab;
    }
    setActivePage(tab);
    dispatch(storeLeadManagerActivePage(tab));

    setLoadedTabs((prev) => {
      const isLeadBucket = [
        "all_leads",
        "valid_leads",
        "eligible_leads",
        "interested_leads",
        "followup_leads",
        "joinings",
        "open_leads",
      ].includes(tab);
      return {
        ...prev,
        [tab]: true,
        ...(isLeadBucket ? { leads: true } : {}),
      };
    });

    if (tab === "add_lead") {
      setTabKeys((prev) => ({ ...prev, add_lead: prev.add_lead + 1 }));
    }
  };

  const handleRefresh = () => {
    const today = new Date();
    const todayFormatted = moment(today).format("YYYY-MM-DD");

    if (activePage === "followup") {
      dispatch(
        storeFollowUpFilterValues({
          searchValue: null,
          filterType: 1,
          start_date: todayFormatted,
          end_date: todayFormatted,
          user_id: null,
          status_id: null,
          pageNumber: 1,
          pageLimit: 10,
        }),
      );
    } else if (
      [
        "all_leads",
        "valid_leads",
        "eligible_leads",
        "interested_leads",
        "followup_leads",
        "joinings",
        "open_leads",
      ].includes(activePage)
    ) {
      const bucketMapping = {
        all_leads: "all",
        valid_leads: "Valid Leads",
        eligible_leads: "Eligible Leads",
        interested_leads: "Interested Leads",
        followup_leads: "Followup Leads",
        joinings: "Joinings",
        open_leads: "Open Leads",
      };
      dispatch(
        storeLeadFilterValues({
          searchValue: null,
          filterType: 1,
          start_date: todayFormatted,
          end_date: todayFormatted,
          user_id: null,
          mode_of_training: null,
          lead_source: null,
          lead_sub_source: null,
          origin: null,
          lead_status_id: null,
          bucket: bucketMapping[activePage],
          call_getraapi: true,
          pageNumber: 1,
          pageLimit: 10,
        }),
      );
    } else if (activePage === "live_leads") {
      dispatch(storeLiveLeadSelectedDates([todayFormatted, todayFormatted]));
      dispatch(storeLiveLeadSearchValue(null));
      dispatch(storeLiveLeadFilterType(1));
    } else if (activePage === "assign_leads") {
      dispatch(
        storeAssignLeadFilterValues({
          searchValue: null,
          filterType: 1,
          start_date: todayFormatted,
          end_date: todayFormatted,
          pageNumber: 1,
          pageLimit: 10,
        }),
      );
    } else if (activePage === "junk") {
      dispatch(
        storeJunkLeadFilterValues({
          searchValue: null,
          filterType: 1,
          start_date: todayFormatted,
          end_date: todayFormatted,
          pageNumber: 1,
          pageLimit: 10,
        }),
      );
    }
    setTabKeys((prev) => {
      const isLeadBucket = [
        "all_leads",
        "valid_leads",
        "eligible_leads",
        "interested_leads",
        "followup_leads",
        "joinings",
        "open_leads",
      ].includes(activePage);

      const keyToIncrement = isLeadBucket ? "leads" : activePage;

      return {
        ...prev,
        [keyToIncrement]: (prev[keyToIncrement] || 0) + 1, // change key to remount
      };
    });
    // setRefreshToggle(!refreshToggle);
  };

  const refreshLeadFollowUp = () => {
    setTabKeys((prev) => ({
      ...prev,
      followup: prev.followup + 1,
    }));
  };

  const refreshLeads = () => {
    setTriggerApi((prev) => !prev);
  };

  const refreshAssignLeads = () => {
    setRefreshToggle((prev) => !prev);
  };

  const refreshJunkLeads = () => {
    setTabKeys((prev) => ({
      ...prev,
      junk: prev.junk + 1,
    }));
  };

  if (!isReduxReset) {
    return null;
  }

  return (
    <div>
      <div
        className="settings_tabbutton_maincontainer"
        style={{ marginBottom: "8px" }}
      >
        <ScrollableTabContainer>
          {permissions.includes("Add Lead Button") && (
            <div
              className={
                activePage === "add_lead"
                  ? "addlead_tab_activebutton"
                  : "addlead_tab_inactivebutton"
              }
              onClick={() => handleTabClick("add_lead")}
            >
              <p style={{ margin: 0 }}>Add Lead</p>
            </div>
          )}

          <Tooltip
            placement="top"
            title={
              assignedPendingCount > 0
                ? `${assignedPendingCount} Open & Assigned ${assignedPendingCount === 1 ? "lead" : "leads"} pending action`
                : ""
            }
          >
            <div
              className={
                activePage === "assign_leads"
                  ? "assignleads_tab_activebutton"
                  : "assignleads_tab_inactivebutton"
              }
              onClick={() => handleTabClick("assign_leads")}
              style={{ position: "relative" }}
            >
              <p style={{ margin: 0 }}>{`Shared Leads (${assignLeadCount})`}</p>
              {assignedPendingCount > 0 && (
                <span className="assignleads_corner_badge">
                  {assignedPendingCount}
                </span>
              )}
            </div>
          </Tooltip>

          <div
            className={
              [
                "all_leads",
                "leads",
                "valid_leads",
                "eligible_leads",
                "interested_leads",
              ].includes(activePage)
                ? "allleads_tab_activebutton"
                : "allleads_tab_inactivebutton"
            }
            onClick={() => handleTabClick("all_leads")}
          >
            <p style={{ margin: 0 }}>{`All Leads (${bucketCounts.all})`}</p>
          </div>

          <div
            className={
              activePage === "direct"
                ? "directleads_tab_activebutton"
                : "directleads_tab_inactivebutton"
            }
            onClick={() => handleTabClick("direct")}
          >
            <p style={{ margin: 0 }}>Direct</p>
          </div>
          {/* <div
            className={
              activePage === "followup_leads"
                ? "followupleads_tab_activebutton"
                : "followupleads_tab_inactivebutton"
            }
            onClick={() => handleTabClick("followup_leads")}
          >
            <p
              style={{ margin: 0 }}
            >{`Followup Leads (${bucketCounts.followup_leads || 0})`}</p>
          </div> */}

          <div
            className={
              activePage === "joinings"
                ? "joinings_tab_activebutton"
                : "joinings_tab_inactivebutton"
            }
            onClick={() => handleTabClick("joinings")}
          >
            <p style={{ margin: 0 }}>{`Joinings (${bucketCounts.joinings})`}</p>
          </div>

          <div
            className={
              activePage === "open_leads"
                ? "open_leads_tab_activebutton"
                : "open_leads_tab_inactivebutton"
            }
            onClick={() => handleTabClick("open_leads")}
          >
            <p
              style={{ margin: 0 }}
            >{`Open Leads (${bucketCounts.open_leads || 0})`}</p>
          </div>
        </ScrollableTabContainer>

        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          <Tooltip placement="top" title="Refresh">
            <Button
              className="leadmanager_refresh_button"
              onClick={handleRefresh}
            >
              <RedoOutlined className="refresh_icon" />
            </Button>
          </Tooltip>
        </div>
      </div>

      {loadedTabs.leads && (
        <div
          style={{
            display: [
              "all_leads",
              "valid_leads",
              "eligible_leads",
              "interested_leads",
              "followup_leads",
              "joinings",
              "open_leads",
            ].includes(activePage)
              ? "block"
              : "none",
          }}
        >
          <Leads
            activePage={activePage}
            triggerApi={triggerApi}
            setTriggerApi={setTriggerApi}
            key={tabKeys.leads}
            refreshLeadFollowUp={refreshLeadFollowUp}
            bucketCounts={bucketCounts}
            setBucketCounts={setBucketCounts}
            onSelectLeadBucket={handleTabClick}
            leadTypeOptions={leadTypeOptions}
            setLeadCountLoading={setLeadCountLoading}
            setRefreshToggle={setRefreshToggle}
            onEditLead={(itemData, isReAssign) => {
              setEditLeadItem(itemData);
              setIsReAssignLead(isReAssign);
              handleTabClick("add_lead");
            }}
            allUsersList={allUsersList}
            allBranchesData={allBranchesData}
          />
        </div>
      )}

      {activePage === "direct" && (
        <div
          style={{
            marginTop: "20px",
            padding: "56px 24px",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: "10px",
            textAlign: "center",
          }}
        >
          <p
            style={{
              margin: "0 0 6px 0",
              fontSize: "16px",
              fontWeight: 600,
              color: "#0f172a",
            }}
          >
            Direct Leads — Coming Soon
          </p>
          <p
            style={{
              margin: 0,
              fontSize: "13px",
              color: "#64748b",
            }}
          >
            This feature is currently under development. Soon you will be able
            to view and manage all direct walk-in and direct inquiry leads here.
          </p>
        </div>
      )}

      {loadedTabs.assign_leads && (
        <div
          style={{
            display: activePage === "assign_leads" ? "block" : "none",
          }}
        >
          <AssignLeads
            key={tabKeys.assign_leads}
            refreshToggle={refreshToggle}
            refreshLeads={refreshLeads}
            refreshLeadFollowUp={refreshLeadFollowUp}
            leadTypeOptions={leadTypeOptions}
            refreshJunkLeads={refreshJunkLeads}
            setAssignLeadCount={setAssignLeadCount}
            setAssignedPendingCount={setAssignedPendingCount}
            onPickLead={(itemData) => {
              setPickLeadItem(itemData);
              handleTabClick("add_lead");
            }}
          />
        </div>
      )}

      {loadedTabs.add_lead && (
        <div
          style={{
            display: activePage === "add_lead" ? "block" : "none",
          }}
        >
          <AddNewLead
            key={tabKeys.add_lead}
            setActivePage={handleTabClick}
            leadTypeOptions={leadTypeOptions}
            allBranchesData={allBranchesData}
            subUsers={childUsers}
            liveLeadItem={pickLeadItem}
            updateLeadItem={editLeadItem}
            isReAssign={isReAssignLead}
            allUsersList={allUsersList}
            callgetLeadsApi={(dontSwitchTab, isCancel, isReAssign) => {
              console.log(
                "callgetLeadsApi",
                dontSwitchTab,
                isCancel,
                isReAssign,
              );
              if (isCancel && pickedFromLiveLeads) {
                setPickLeadItem(null);
                setPickedFromLiveLeads(false);
                navigate("/live-leads");
                return;
              }
              if (!isCancel) {
                setPickLeadItem(null);
                setPickedFromLiveLeads(false);
                setEditLeadItem(null);
                setIsReAssignLead(false);
              }
              if (!dontSwitchTab) {
                handleTabClick(prevActivePageRef.current);
              }
              if (!isCancel) {
                refreshLeads();
              }
              if (isReAssign) {
                refreshAssignLeads();
              }
              // refreshLeadFollowUp();
            }}
          />
        </div>
      )}
    </div>
  );
}
