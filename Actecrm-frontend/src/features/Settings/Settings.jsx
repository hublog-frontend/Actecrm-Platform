import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import "./styles.css";
import Users from "./Users";
import PageAccess from "./PageAccess";
import RegionAndBranches from "./RegionsAndBranches";
import { useDispatch } from "react-redux";
import {
  getAllPermissions,
  getGroups,
  getRoles,
  getUsers,
} from "../ApiService/action";
import {
  storeAdmissionsModulePermissionList,
  storeAllUsersList,
  storeAssessmentModulePermissionList,
  storeBulkSearchModulePermissionList,
  storeCommonModulePermissionList,
  storeCustomersModulePermissionList,
  storeDashboardModulePermissionList,
  storeEmailTemplateModulePermissionList,
  storeFeesPendingModulePermissionList,
  storeGroupList,
  storeLeadFollowupModulePermissionList,
  storeLeadsModulePermissionList,
  storeMarketingModulePermissionList,
  storePermissionsList,
  storePlacementModulePermissionList,
  storeReportsModulePermissionList,
  storeRoleList,
  storeRoleSearchValue,
  storeServerModulePermissionList,
  storeSettingsCourseList,
  storeSettingsModulePermissionList,
  storeTicketsModulePermissionList,
  storeTrainerPaymentModulePermissionList,
  storeTrainersModulePermissionList,
  storeUserSearchValue,
  storeUsersList,
} from "../Redux/Slice";
import { useSelector } from "react-redux";
import Courses from "./Courses";
import { getCurrentandPreviousweekDate } from "../Common/Validation";

export default function Settings() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const courseData = useSelector((state) => state.settingscourselist);

  const [activePage, setActivePage] = useState("users");
  const [hasVisitedBranches, setHasVisitedBranches] = useState(false);
  const [hasVisitedPageAccess, setHasVisitedPageAccess] = useState(false);
  const [hasVisitedCourses, setHasVisitedCourses] = useState(false);

  useEffect(() => {
    if (activePage === "branches") {
      setHasVisitedBranches(true);
    }
    if (activePage === "pageaccess") {
      setHasVisitedPageAccess(true);
    }
    if (activePage === "courses") {
      setHasVisitedCourses(true);
    }
  }, [activePage]);
  const [usersCount, setUsersCount] = useState(0);
  const [coursesCount, setCoursesCount] = useState(0);
  const [userTableLoading, setUserTableLoading] = useState(true);
  const [groupLoading, setGroupLoading] = useState(true);
  const [roleLoading, setRoleLoading] = useState(true);
  const [callUsersApi, setCallUsersApi] = useState(true);
  //permissions
  const permissions = useSelector((state) => state.userpermissions);

  //pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  useEffect(() => {
    dispatch(storeUserSearchValue(null));
  }, []);

  useEffect(() => {
    dispatch(storeRoleSearchValue(null));
    if (permissions.length >= 1) {
      if (!permissions.includes("Settings Page")) {
        navigate("/dashboard");
        return;
      }
      getUsersData();
    }
  }, [permissions]);

  const getUsersData = async () => {
    console.log("callllllll", callUsersApi);
    if (callUsersApi == false) {
      return;
    }
    setUserTableLoading(true);
    const payload = {
      page: 1,
      limit: 10,
      include_profile_image: true,
    };
    try {
      const response = await getUsers(payload);
      console.log("users response", response);
      dispatch(storeUsersList(response?.data?.data?.data || []));
      const pagination = response?.data?.data?.pagination;
      setPagination({
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages: pagination.totalPages,
      });
    } catch (error) {
      dispatch(storeUsersList([]));
      dispatch(storeAllUsersList([]));
    } finally {
      setTimeout(() => {
        setUserTableLoading(false);
        setCallUsersApi(false);
        getAllUsersData();
      }, 300);
    }
  };

  const getAllUsersData = async () => {
    const payload = {
      page: 1,
      limit: 1000,
      include_profile_image: true,
    };
    try {
      const response = await getUsers(payload);
      console.log("all usersss", response);
      const pagination = response?.data?.data?.pagination;
      setUsersCount(pagination.total);
      dispatch(storeAllUsersList(response?.data?.data?.data || []));
    } catch (error) {
      dispatch(storeAllUsersList([]));
      console.log(error);
    } finally {
      setTimeout(() => {
        getRolesData();
      }, 300);
    }
  };

  const getGroupsData = async () => {
    try {
      const response = await getGroups();
      console.log("groups response", response);
      dispatch(storeGroupList(response?.data?.data || []));
    } catch (error) {
      dispatch(storeGroupList([]));
      console.log("group error", error);
    } finally {
      setTimeout(() => {
        setGroupLoading(false);
        getRolesData();
      }, 300);
    }
  };

  const getRolesData = async () => {
    try {
      const response = await getRoles();
      console.log("roles response", response);
      dispatch(storeRoleList(response?.data?.data || []));
    } catch (error) {
      dispatch(storeRoleList([]));
      console.log("roles error", error);
    } finally {
      setTimeout(() => {
        setRoleLoading(false);
        getPermissionsData();
      }, 300);
    }
  };

  const getPermissionsData = async () => {
    try {
      const response = await getAllPermissions();
      console.log("all permissions response", response);
      const allPermissions = response?.data?.data || [];
      dispatch(storePermissionsList(allPermissions));

      //filter common module
      const commonModule = allPermissions.filter((f) => f.section === "Common");
      const commonCustomOrder = [
        "View Datas Across All Regions",
        "Region-Wise Filtering",
        "Branch-Wise Filtering",
        "User-Wise Filtering",
        "Lead Executive Filter",
      ];

      const commonSortedArray = commonModule.sort(
        (a, b) =>
          commonCustomOrder.indexOf(a.permission_name) -
          commonCustomOrder.indexOf(b.permission_name),
      );

      const updateCommonModule = commonSortedArray.map((u) => {
        return { ...u, checked: false };
      });

      dispatch(storeCommonModulePermissionList(updateCommonModule));

      //filter assessment module
      const assessmentModule = allPermissions.filter(
        (f) => f.section === "Assessment Module",
      );
      const assessmentCustomOrder = ["Assessment Page", "Manage Assessments"];

      const assessmentSortedArray = assessmentModule.sort(
        (a, b) =>
          assessmentCustomOrder.indexOf(a.permission_name) -
          assessmentCustomOrder.indexOf(b.permission_name),
      );

      const updateAssessmentModule = assessmentSortedArray.map((u) => {
        return { ...u, checked: false };
      });

      dispatch(storeAssessmentModulePermissionList(updateAssessmentModule));

      //filter dashboard module
      const dashboardModule = allPermissions.filter(
        (f) => f.section === "Dashboard Module",
      );
      const dashboardCustomOrder = [
        "Dashboard Page",
        "Key Performance Indicators",
        "Daily Performance Trajectory",
        "Pre-Sales Conversion Funnel",
        "Region-Wise Performance",
        "Branch-Wise Performance",
        "User-Wise Performance Chart",
        "Lead Acquisition Mix",
        "Collections & Payment Modes",
        "Lead Temperature & Screening",
        "Top Enrolled Courses",
        "Post-Sales RA & HR Updation Lifecycle",
        "Support Tickets",
        "Trainer Payouts",
        "Server Fulfillment",
        "Top Sales & Admission Executives",
      ];

      const dashboardSortedArray = dashboardModule.sort(
        (a, b) =>
          dashboardCustomOrder.indexOf(a.permission_name) -
          dashboardCustomOrder.indexOf(b.permission_name),
      );

      const updateDashboardModule = dashboardSortedArray.map((u) => {
        return { ...u, checked: false };
      });

      dispatch(storeDashboardModulePermissionList(updateDashboardModule));

      //filter lead module
      const leadsModule = allPermissions.filter(
        (f) => f.section === "Leads Module",
      );
      const leadsCustomOrder = [
        "Lead Manager Page",
        "Add Lead Button",
        "Add Lead With Existing Mobile Number",
        "Edit Lead Button",
        "Edit Lead Mobile Number",
        "Assign Lead",
        "Show Lead Executive Id",
        "Add Quality Comment",
        "Whatsapp Lead Source",
        "Junk Leads Tab",
        "Show Origin in Live Leads",
        "Revert to Live Leads",
        "View All Assigned Leads",
        "Download Leads",
        "Pick Open Leads",
      ];

      const leadsSortedArray = leadsModule.sort(
        (a, b) =>
          leadsCustomOrder.indexOf(a.permission_name) -
          leadsCustomOrder.indexOf(b.permission_name),
      );

      const updateLeadsModule = leadsSortedArray.map((u) => {
        return { ...u, checked: false };
      });

      dispatch(storeLeadsModulePermissionList(updateLeadsModule));

      //filter lead followup module
      const leadsFollowupModule = allPermissions.filter(
        (f) => f.section === "Lead Followup Module",
      );
      const updateLeadFollowupModule = leadsFollowupModule.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeLeadFollowupModulePermissionList(updateLeadFollowupModule));

      //filter admissions module
      const admissionsModule = allPermissions.filter(
        (f) => f.section === "Admissions Module",
      );
      const admissionsCustomOrder = ["Admissions Page"];

      const admissionsSortedArray = admissionsModule.sort(
        (a, b) =>
          admissionsCustomOrder.indexOf(a.permission_name) -
          admissionsCustomOrder.indexOf(b.permission_name),
      );

      const updateAdmissionsModule = admissionsSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeAdmissionsModulePermissionList(updateAdmissionsModule));

      //filter customers module
      const customersModule = allPermissions.filter(
        (f) => f.section === "Customers Module",
      );
      const customersCustomOrder = [
        "Download Registration Form",
        "Update Customer",
        "Update Payment",
        "Update Payment Master",
        "Update Discount",
        "Finance Verify",
        "Student Verify",
        "Trainer Assign",
        "Trainer Verify",
        "Approve Trainer",
        "Update Assigned Trainer",
        "Class Schedule",
        "Update Trainer Coordination",
        "Update Class Going",
        "Passedout Process",
        "Update Passedout Process",
        "Update Certificate Details",
        "Review Verify",
        "Others Checkbox",
        "Download Customers Data",
        "Refund Approval",
        "Refund Completion",
      ];

      const customersSortedArray = customersModule.sort(
        (a, b) =>
          customersCustomOrder.indexOf(a.permission_name) -
          customersCustomOrder.indexOf(b.permission_name),
      );

      const updateCustomersModule = customersSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeCustomersModulePermissionList(updateCustomersModule));

      //filter fees pending module
      const feesPendingModule = allPermissions.filter(
        (f) => f.section === "Accounts Module",
      );

      const feesPendingCustomOrder = [
        "Accounts Page",
        "Finance Verify",
        "Add Part Payment",
        "Show Refund Tab",
        "Refund Approval",
        "Refund Completion",
      ];

      const feesPendingSortedArray = feesPendingModule.sort(
        (a, b) =>
          feesPendingCustomOrder.indexOf(a.permission_name) -
          feesPendingCustomOrder.indexOf(b.permission_name),
      );

      const updateFeesPendingModule = feesPendingSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeFeesPendingModulePermissionList(updateFeesPendingModule));

      //filter bulk search module
      const bulkSearchModule = allPermissions.filter(
        (f) => f.section === "Bulk Search",
      );
      const bulkSearchCustomOrder = ["Bulk Search Page", "Download Access"];

      const bulkSearchSortedArray = bulkSearchModule.sort(
        (a, b) =>
          bulkSearchCustomOrder.indexOf(a.permission_name) -
          bulkSearchCustomOrder.indexOf(b.permission_name),
      );

      const updateBulkSearchModule = bulkSearchSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeBulkSearchModulePermissionList(updateBulkSearchModule));

      //filter server module
      const serverModule = allPermissions.filter(
        (f) => f.section === "Server Module",
      );
      const serverCustomOrder = [
        "Server Page",
        "View All Candidate Server Details",
        "Raise Server",
        "Server Details Update",
        "Server Approve",
        "Server Purchase",
        "Show Server Cost & Vendor",
        "Server Issue",
        "Server Re-Purchase",
      ];

      const serverSortedArray = serverModule.sort(
        (a, b) =>
          serverCustomOrder.indexOf(a.permission_name) -
          serverCustomOrder.indexOf(b.permission_name),
      );

      const updateServerModule = serverSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeServerModulePermissionList(updateServerModule));

      //filter placement module
      const placementModule = allPermissions.filter(
        (f) => f.section === "Placement Module",
      );
      const placementCustomOrder = ["Placement Page"];

      const placementSortedArray = placementModule.sort(
        (a, b) =>
          placementCustomOrder.indexOf(a.permission_name) -
          placementCustomOrder.indexOf(b.permission_name),
      );

      const updatePlacementModule = placementSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storePlacementModulePermissionList(updatePlacementModule));

      //filter marketing module
      const marketingModule = allPermissions.filter(
        (f) => f.section === "Marketing Module",
      );
      const marketingCustomOrder = ["Marketing Page"];

      const marketingSortedArray = marketingModule.sort(
        (a, b) =>
          marketingCustomOrder.indexOf(a.permission_name) -
          marketingCustomOrder.indexOf(b.permission_name),
      );

      const updateMarketingModule = marketingSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeMarketingModulePermissionList(updateMarketingModule));

      //filter trainers module
      const trainersModule = allPermissions.filter(
        (f) => f.section === "Trainers Module",
      );
      const updateTrainersModule = trainersModule.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeTrainersModulePermissionList(updateTrainersModule));

      //filter trainers payment module
      const trainerPaymentModule = allPermissions.filter(
        (f) => f.section === "Trainer Payment Module",
      );

      const trainerPaymentCustomOrder = [
        "Trainer Payment Page",
        "Show Ready to Pay & Paid Buckets",
        "View Financial Details",
        "Payment Approval",
        "Payment Completion",
        "Add Direct Payment",
        "Download Trainer Payment Data",
        "Delete Trainer Payment",
      ];

      const trainerPaymentSortedArray = trainerPaymentModule.sort(
        (a, b) =>
          trainerPaymentCustomOrder.indexOf(a.permission_name) -
          trainerPaymentCustomOrder.indexOf(b.permission_name),
      );

      const updateTrainerPaymentModule = trainerPaymentSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(
        storeTrainerPaymentModulePermissionList(updateTrainerPaymentModule),
      );

      //filter email template module
      const emailTemplateModule = allPermissions.filter(
        (f) => f.section === "Email Template Module",
      );
      const updateEmailTemplateModule = emailTemplateModule.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(
        storeEmailTemplateModulePermissionList(updateEmailTemplateModule),
      );

      //filter reports module
      const reportsModule = allPermissions.filter(
        (f) => f.section === "Reports Module",
      );
      const reportsCustomOrder = [
        "Reports Page",
        "View Reports Across All Regions",
        "Pre-Sales Report",
        "Post-Sales Report",
        "Admission Report",
        "Accounts Report",
        "Trainer Payment Report",
        "Server Report",
        "Tickets Report",
      ];

      const reportsSortedArray = reportsModule.sort(
        (a, b) =>
          reportsCustomOrder.indexOf(a.permission_name) -
          reportsCustomOrder.indexOf(b.permission_name),
      );
      const updateReportsModule = reportsSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeReportsModulePermissionList(updateReportsModule));

      //filter tickets module
      const ticketsModule = allPermissions.filter(
        (f) => f.section === "Tickets Module",
      );
      const ticketsCustomOrder = [
        "Add Ticket",
        "Edit Ticket",
        "Assign Ticket",
        "Add Ticket Comment",
        "Close Ticket",
        "Show All Tickets",
      ];

      const ticketsSortedArray = ticketsModule.sort(
        (a, b) =>
          ticketsCustomOrder.indexOf(a.permission_name) -
          ticketsCustomOrder.indexOf(b.permission_name),
      );

      const updateTicketsModule = ticketsSortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeTicketsModulePermissionList(updateTicketsModule));

      //filter settings module
      const settingsModule = allPermissions.filter(
        (f) => f.section === "Settings Module",
      );
      // Define the custom order
      const customOrder = [
        "Settings Page",
        "Add User",
        "Update User",
        "Delete User",
        "Add Role",
        "Update Role",
        "Delete Role",
        "Add Permissions",
      ];

      const sortedArray = settingsModule.sort(
        (a, b) =>
          customOrder.indexOf(a.permission_name) -
          customOrder.indexOf(b.permission_name),
      );

      const updateSettingsModule = sortedArray.map((u) => {
        return { ...u, checked: false };
      });
      dispatch(storeSettingsModulePermissionList(updateSettingsModule));
    } catch (error) {
      dispatch(storePermissionsList([]));
      console.log("all permissions error", error);
    }
  };

  return (
    <div>
      <div className="settings_tabbutton_maincontainer">
        <div style={{ display: "flex", gap: "18px" }}>
          <button
            className={
              activePage === "users"
                ? "settings_tab_activebutton"
                : "settings_tab_inactivebutton"
            }
            onClick={() => setActivePage("users")}
          >
            {`Users ( ${usersCount} )`}
          </button>
          <button
            className={
              activePage === "branches"
                ? "settings_tab_activebutton"
                : "settings_tab_inactivebutton"
            }
            onClick={() => setActivePage("branches")}
          >
            Regions & Branches
          </button>
          <button
            className={
              activePage === "pageaccess"
                ? "settings_tab_activebutton"
                : "settings_tab_inactivebutton"
            }
            onClick={() => setActivePage("pageaccess")}
          >
            Page Access
          </button>
          <button
            className={
              activePage === "courses"
                ? "settings_tab_activebutton"
                : "settings_tab_inactivebutton"
            }
            onClick={() => setActivePage("courses")}
          >
            {`Courses ${coursesCount >= 1 ? `( ${coursesCount} )` : ""}`}
          </button>
        </div>
      </div>

      <div style={{ display: activePage === "users" ? "block" : "none" }}>
        <Users
          userTableLoading={userTableLoading}
          setUserTableLoading={setUserTableLoading}
          setUsersCount={setUsersCount}
          pagination={pagination}
          setPagination={setPagination}
        />
      </div>

      {hasVisitedPageAccess && (
        <div
          style={{ display: activePage === "pageaccess" ? "block" : "none" }}
        >
          <PageAccess
            groupLoading={groupLoading}
            setGroupLoading={setGroupLoading}
            roleLoading={roleLoading}
            setRoleLoading={setRoleLoading}
          />
        </div>
      )}

      {hasVisitedBranches && (
        <div style={{ display: activePage === "branches" ? "block" : "none" }}>
          <RegionAndBranches />
        </div>
      )}

      {hasVisitedCourses && (
        <div style={{ display: activePage === "courses" ? "block" : "none" }}>
          <Courses setCoursesCount={setCoursesCount} />
        </div>
      )}
    </div>
  );
}
