import { createSlice } from "@reduxjs/toolkit";

const initialState = [];

const loginUserProfileBase64 = null;
const loginUserProfileBase64Slice = createSlice({
  name: "loginuserprofilebase64",
  initialState: loginUserProfileBase64,
  reducers: {
    storeloginUserProfileBase64(state, action) {
      state = action.payload;
      return state;
    },
  },
});

let activepage = "";
const leadManagerActivePageSlice = createSlice({
  name: "leadmanageractivepage",
  initialState: activepage,
  reducers: {
    storeLeadManagerActivePage(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const globalRegionsListSlice = createSlice({
  name: "globalregionslist",
  initialState,
  reducers: {
    storeGlobalRegionsList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const courseListSlice = createSlice({
  name: "courselist",
  initialState,
  reducers: {
    storeCourseList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const areaListSlice = createSlice({
  name: "arealist",
  initialState,
  reducers: {
    storeAreaList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const usersListSlice = createSlice({
  name: "userslist",
  initialState,
  reducers: {
    storeUsersList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const userSearchValue = null;
const userSearchValueSlice = createSlice({
  name: "usersearchvalue",
  initialState: userSearchValue,
  reducers: {
    storeUserSearchValue(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const allUsersListSlice = createSlice({
  name: "alluserslist",
  initialState,
  reducers: {
    storeAllUsersList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const groupListSlice = createSlice({
  name: "grouplist",
  initialState,
  reducers: {
    storeGroupList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const roleListSlice = createSlice({
  name: "rolelist",
  initialState,
  reducers: {
    storeRoleList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const roleSearchValue = null;
const roleSearchValueSlice = createSlice({
  name: "rolesearchvalue",
  initialState: roleSearchValue,
  reducers: {
    storeRoleSearchValue(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const actionId = null;
const nxtFollowupActionIdSlice = createSlice({
  name: "nxtfollowupactionid",
  initialState: actionId,
  reducers: {
    storeNxtFollowupActionId(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const permissionsListSlice = createSlice({
  name: "permissionslist",
  initialState,
  reducers: {
    storePermissionsList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const commonModulePermissionListSlice = createSlice({
  name: "commonmodulepermissionlist",
  initialState,
  reducers: {
    storeCommonModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const assessmentModulePermissionListSlice = createSlice({
  name: "assessmentmodulepermissionlist",
  initialState,
  reducers: {
    storeAssessmentModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const dashboardModulePermissionListSlice = createSlice({
  name: "dashboardmodulepermissionlist",
  initialState,
  reducers: {
    storeDashboardModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const leadsModulePermissionListSlice = createSlice({
  name: "leadsmodulepermissionlist",
  initialState,
  reducers: {
    storeLeadsModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const leadFollowupModulePermissionListSlice = createSlice({
  name: "leadfollowupmodulepermissionlist",
  initialState,
  reducers: {
    storeLeadFollowupModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const admissionsModulePermissionListSlice = createSlice({
  name: "admissionsmodulepermissionlist",
  initialState,
  reducers: {
    storeAdmissionsModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const customersModulePermissionListSlice = createSlice({
  name: "customersmodulepermissionlist",
  initialState,
  reducers: {
    storeCustomersModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const feesPendingModulePermissionListSlice = createSlice({
  name: "feespendingmodulepermissionlist",
  initialState,
  reducers: {
    storeFeesPendingModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const bulkSearchModulePermissionListSlice = createSlice({
  name: "bulksearchmodulepermissionlist",
  initialState,
  reducers: {
    storeBulkSearchModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const serverModulePermissionListSlice = createSlice({
  name: "servermodulepermissionlist",
  initialState,
  reducers: {
    storeServerModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const placementModulePermissionListSlice = createSlice({
  name: "placementmodulepermissionlist",
  initialState,
  reducers: {
    storePlacementModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const marketingModulePermissionListSlice = createSlice({
  name: "marketingmodulepermissionlist",
  initialState,
  reducers: {
    storeMarketingModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const trainersModulePermissionListSlice = createSlice({
  name: "trainersmodulepermissionlist",
  initialState,
  reducers: {
    storeTrainersModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const trainerPaymentModulePermissionListSlice = createSlice({
  name: "trainerpaymentmodulepermissionlist",
  initialState,
  reducers: {
    storeTrainerPaymentModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const emailTemplateModulePermissionListSlice = createSlice({
  name: "emailtemplatemodulepermissionlist",
  initialState,
  reducers: {
    storeEmailTemplateModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const reportsModulePermissionListSlice = createSlice({
  name: "reportsmodulepermissionlist",
  initialState,
  reducers: {
    storeReportsModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const settingsModulePermissionListSlice = createSlice({
  name: "settingsmodulepermissionlist",
  initialState,
  reducers: {
    storeSettingsModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const ticketsModulePermissionListSlice = createSlice({
  name: "ticketsmodulepermissionlist",
  initialState,
  reducers: {
    storeTicketsModulePermissionList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const settingsCourseListSlice = createSlice({
  name: "settingscourselist",
  initialState,
  reducers: {
    storeSettingsCourseList(state, action) {
      state = action.payload;
      return state;
    },
  },
});

//permissions
const childUsersSlice = createSlice({
  name: "childusers",
  initialState,
  reducers: {
    storeChildUsers(state, action) {
      return [...action.payload]; // ensures new array reference
    },
  },
});

const downlineUsersSlice = createSlice({
  name: "downlineusers",
  initialState,
  reducers: {
    storeDownlineUsers(state, action) {
      return [...action.payload]; // ensures new array reference
    },
  },
});

const userPermissionsSlice = createSlice({
  name: "userpermissions",
  initialState,
  reducers: {
    storeUserPermissions(state, action) {
      return [...action.payload]; // ensures new array reference
    },
  },
});
//lead followup
const followUpFilterValues = {
  searchValue: null,
  filterType: 1,
  start_date: null,
  end_date: null,
  user_id: null,
  status_id: null,
  status_name: null,
  pageNumber: 1,
  pageLimit: 10,
};

const followUpFilterValuesSlice = createSlice({
  name: "followupfiltervalues",
  initialState: followUpFilterValues,
  reducers: {
    storeFollowUpFilterValues(state, action) {
      return {
        ...state,
        ...action.payload, // merge object
      };
    },
    resetFollowUpFilterValues() {
      return followUpFilterValues;
    },
  },
});

const followup_status_counts = null;
const followupStatusCountsSlice = createSlice({
  name: "followupstatuscounts",
  initialState,
  reducers: {
    storeFollowupStatusCounts(state, action) {
      state = action.payload;
      return state;
    },
  },
});

//main lead page
const leadFilterValues = {
  searchValue: null,
  filterType: 1,
  start_date: null,
  end_date: null,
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
};

const leadFilterValuesSlice = createSlice({
  name: "leadfiltervalues",
  initialState: leadFilterValues,
  reducers: {
    storeLeadFilterValues(state, action) {
      return {
        ...state,
        ...action.payload, // merge object
      };
    },
  },
});

//junk lead page
const junkLeadFilterValues = {
  searchValue: null,
  filterType: 1,
  start_date: null,
  end_date: null,
  pageNumber: 1,
  pageLimit: 10,
};

const junkLeadFilterValuesSlice = createSlice({
  name: "junkleadfiltervalues",
  initialState: junkLeadFilterValues,
  reducers: {
    storeJunkLeadFilterValues(state, action) {
      return {
        ...state,
        ...action.payload, // merge object
      };
    },
  },
});

//assign lead page
const assignLeadFilterValues = {
  searchValue: null,
  filterType: 1,
  start_date: null,
  end_date: null,
  pageNumber: 1,
  pageLimit: 10,
};

const assignLeadFilterValuesSlice = createSlice({
  name: "assignleadfiltervalues",
  initialState: assignLeadFilterValues,
  reducers: {
    storeAssignLeadFilterValues(state, action) {
      return {
        ...state,
        ...action.payload, // merge object
      };
    },
  },
});

//table columns
const tableColumnsSlice = createSlice({
  name: "tablecolumns",
  initialState,
  reducers: {
    storeTableColumns(state, action) {
      return [...action.payload]; // ensures new array reference
    },
  },
});

//live leads
let liveLeadSearchValue = "";
const liveLeadSearchValueSlice = createSlice({
  name: "liveleadsearchvalue",
  initialState: liveLeadSearchValue,
  reducers: {
    storeLiveLeadSearchValue(state, action) {
      state = action.payload;
      return state;
    },
  },
});

let liveLeadFilterType = "";
const liveLeadFilterTypeSlice = createSlice({
  name: "liveleadfiltertype",
  initialState: liveLeadFilterType,
  reducers: {
    storeLiveLeadFilterType(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const liveLeadSelectedDatesSlice = createSlice({
  name: "liveleadselecteddates",
  initialState,
  reducers: {
    storeLiveLeadSelectedDates(state, action) {
      state = action.payload;
      return state;
    },
  },
});

const bulkSearchDataSlice = createSlice({
  name: "bulksearchdata",
  initialState,
  reducers: {
    storeBulkSearchData(state, action) {
      state = action.payload;
      return state;
    },
  },
});

//define slice
export const { storeloginUserProfileBase64 } =
  loginUserProfileBase64Slice.actions;
export const { storeLeadManagerActivePage } =
  leadManagerActivePageSlice.actions;
export const { storeGlobalRegionsList } = globalRegionsListSlice.actions;
export const { storeCourseList } = courseListSlice.actions;
export const { storeAreaList } = areaListSlice.actions;
export const { storeUserSearchValue } = userSearchValueSlice.actions;
export const { storeUsersList } = usersListSlice.actions;
export const { storeAllUsersList } = allUsersListSlice.actions;
export const { storeNxtFollowupActionId } = nxtFollowupActionIdSlice.actions;
export const { storeGroupList } = groupListSlice.actions;
export const { storeRoleList } = roleListSlice.actions;
export const { storeRoleSearchValue } = roleSearchValueSlice.actions;
export const { storePermissionsList } = permissionsListSlice.actions;
export const { storeCommonModulePermissionList } =
  commonModulePermissionListSlice.actions;
export const { storeAssessmentModulePermissionList } =
  assessmentModulePermissionListSlice.actions;
export const { storeDashboardModulePermissionList } =
  dashboardModulePermissionListSlice.actions;
export const { storeLeadsModulePermissionList } =
  leadsModulePermissionListSlice.actions;
export const { storeLeadFollowupModulePermissionList } =
  leadFollowupModulePermissionListSlice.actions;
export const { storeCustomersModulePermissionList } =
  customersModulePermissionListSlice.actions;
export const { storeAdmissionsModulePermissionList } =
  admissionsModulePermissionListSlice.actions;
export const { storeFeesPendingModulePermissionList } =
  feesPendingModulePermissionListSlice.actions;
export const { storeBulkSearchModulePermissionList } =
  bulkSearchModulePermissionListSlice.actions;
export const { storeServerModulePermissionList } =
  serverModulePermissionListSlice.actions;
export const { storePlacementModulePermissionList } =
  placementModulePermissionListSlice.actions;
export const { storeMarketingModulePermissionList } =
  marketingModulePermissionListSlice.actions;
export const { storeTrainersModulePermissionList } =
  trainersModulePermissionListSlice.actions;
export const { storeTrainerPaymentModulePermissionList } =
  trainerPaymentModulePermissionListSlice.actions;
export const { storeEmailTemplateModulePermissionList } =
  emailTemplateModulePermissionListSlice.actions;
export const { storeReportsModulePermissionList } =
  reportsModulePermissionListSlice.actions;
export const { storeSettingsModulePermissionList } =
  settingsModulePermissionListSlice.actions;
export const { storeTicketsModulePermissionList } =
  ticketsModulePermissionListSlice.actions;
export const { storeSettingsCourseList } = settingsCourseListSlice.actions;
export const { storeChildUsers } = childUsersSlice.actions;
export const { storeDownlineUsers } = downlineUsersSlice.actions;
export const { storeUserPermissions } = userPermissionsSlice.actions;
export const { storeTableColumns } = tableColumnsSlice.actions;
export const { storeLiveLeadSearchValue } = liveLeadSearchValueSlice.actions;
export const { storeLiveLeadFilterType } = liveLeadFilterTypeSlice.actions;
export const { storeLiveLeadSelectedDates } =
  liveLeadSelectedDatesSlice.actions;
//followup
export const { storeFollowUpFilterValues, resetFollowUpFilterValues } =
  followUpFilterValuesSlice.actions;
export const { storeFollowupStatusCounts } = followupStatusCountsSlice.actions;
//main lead
export const { storeLeadFilterValues } = leadFilterValuesSlice.actions;
export const { storeJunkLeadFilterValues } = junkLeadFilterValuesSlice.actions;
export const { storeAssignLeadFilterValues } =
  assignLeadFilterValuesSlice.actions;
export const { storeBulkSearchData } = bulkSearchDataSlice.actions;

//create reducer
export const loginUserProfileBase64Reducer =
  loginUserProfileBase64Slice.reducer;
export const leadManagerActivePageReducer = leadManagerActivePageSlice.reducer;
export const globalRegionsListReducer = globalRegionsListSlice.reducer;
export const courseListReducer = courseListSlice.reducer;
export const areaListReducer = areaListSlice.reducer;
export const usersListReducer = usersListSlice.reducer;
export const userSearchValueReducer = userSearchValueSlice.reducer;
export const allUsersListReducer = allUsersListSlice.reducer;
export const groupListReducer = groupListSlice.reducer;
export const roleListReducer = roleListSlice.reducer;
export const roleSearchValueReducer = roleSearchValueSlice.reducer;
export const permissionsListReducer = permissionsListSlice.reducer;
export const childUsersReducer = childUsersSlice.reducer;
export const downlineUsersReducer = downlineUsersSlice.reducer;
export const userPermissionsReducer = userPermissionsSlice.reducer;
export const commonModulePermissionListReducer =
  commonModulePermissionListSlice.reducer;
export const assessmentModulePermissionListReducer =
  assessmentModulePermissionListSlice.reducer;
export const dashboardModulePermissionListReducer =
  dashboardModulePermissionListSlice.reducer;
export const leadsModulePermissionListReducer =
  leadsModulePermissionListSlice.reducer;
export const leadFollowupModulePermissionListReducer =
  leadFollowupModulePermissionListSlice.reducer;
export const customersModulePermissionListReducer =
  customersModulePermissionListSlice.reducer;
export const admissionsModulePermissionListReducer =
  admissionsModulePermissionListSlice.reducer;
export const feesPendingModulePermissionListReducer =
  feesPendingModulePermissionListSlice.reducer;
export const bulkSearchModulePermissionListReducer =
  bulkSearchModulePermissionListSlice.reducer;
export const serverModulePermissionListReducer =
  serverModulePermissionListSlice.reducer;
export const placementModulePermissionListReducer =
  placementModulePermissionListSlice.reducer;
export const marketingModulePermissionListReducer =
  marketingModulePermissionListSlice.reducer;
export const trainersModulePermissionListReducer =
  trainersModulePermissionListSlice.reducer;
export const trainerPaymentModulePermissionListReducer =
  trainerPaymentModulePermissionListSlice.reducer;
export const reportsModulePermissionListReducer =
  reportsModulePermissionListSlice.reducer;
export const emailTemplateModulePermissionListReducer =
  emailTemplateModulePermissionListSlice.reducer;
export const settingsModulePermissionListReducer =
  settingsModulePermissionListSlice.reducer;
export const ticketsModulePermissionListReducer =
  ticketsModulePermissionListSlice.reducer;
export const settingsCourseListReducer = settingsCourseListSlice.reducer;
export const nxtFollowupActionIdReducer = nxtFollowupActionIdSlice.reducer;
export const tableColumnsReducer = tableColumnsSlice.reducer;
export const liveLeadSearchValueReducer = liveLeadSearchValueSlice.reducer;
export const liveLeadFilterTypeReducer = liveLeadFilterTypeSlice.reducer;
export const liveLeadSelectedDatesReducer = liveLeadSelectedDatesSlice.reducer;
export const followUpFilterValuesReducer = followUpFilterValuesSlice.reducer;
export const followupStatusCountsReducer = followupStatusCountsSlice.reducer;
export const LeadFilterValuesReducer = leadFilterValuesSlice.reducer;
export const junkLeadFilterValuesReducer = junkLeadFilterValuesSlice.reducer;
export const assignLeadFilterValuesReducer =
  assignLeadFilterValuesSlice.reducer;
export const bulkSearchDataRecucer = bulkSearchDataSlice.reducer;
