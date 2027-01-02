import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  forwardRef,
  useImperativeHandle,
} from "react";
import "../Admissions/styles.css";
import "./styles.css";
import {
  Row,
  Col,
  Tooltip,
  Checkbox,
  Modal,
  Button,
  Rate,
  Skeleton,
} from "antd";
import { useNavigate } from "react-router-dom";
import { Country, State } from "country-state-city";
import { MdAdd, MdPerson, MdCheck } from "react-icons/md";
import { RiGovernmentLine } from "react-icons/ri";
import { HiOutlineBuildingOffice2 } from "react-icons/hi2";
import {
  FiAlertTriangle,
  FiAward,
  FiBookOpen,
  FiBriefcase,
  FiCalendar,
  FiClock,
  FiCompass,
  FiGlobe,
  FiLayers,
  FiMail,
  FiMapPin,
  FiMonitor,
  FiPhone,
  FiPhoneCall,
  FiPhoneForwarded,
  FiPhoneIncoming,
  FiPhoneMissed,
  FiPower,
  FiSun,
  FiThumbsDown,
  FiThumbsUp,
  FiUser,
  FiUserCheck,
  FiUserPlus,
  FiZap,
} from "react-icons/fi";
import { BiRupee } from "react-icons/bi";
import { InputAdornment } from "@mui/material";
import { FaWhatsapp } from "react-icons/fa";
import CommonInputField from "../Common/CommonInputField";
import PhoneWithCountry from "../Common/PhoneWithCountry";
import CommonSelectField from "../Common/CommonSelectField";
import CommonMuiDatePicker from "../Common/CommonMuiDatePicker";
import CommonTextArea from "../Common/CommonTextArea";
import {
  addressValidator,
  capitalizeWords,
  emailValidator,
  formatToBackendIST,
  getCountryFromDialCode,
  mobileValidator,
  nameValidator,
  priceCategory,
  selectValidator,
} from "../Common/Validation";
import {
  assignDirectLead,
  assignLiveLead,
  createArea,
  createLead,
  createTechnology,
  getAllAreas,
  getAllBranches,
  getBranches,
  getBranchManagers,
  getLeadSubCategory,
  getTechnologies,
  getUsers,
  getUsersByRole,
  getUsersByTheirRole,
  leadEmailAndMobileValidator,
  leadReEntry,
  updateDirectLeadActivity,
  updateLead,
  updateLiveLeadStatus,
  updateWebsiteLeadActivity,
} from "../ApiService/action";
import { useDispatch, useSelector } from "react-redux";
import moment from "moment";
import { CommonMessage } from "../Common/CommonMessage";
import CommonSpinner from "../Common/CommonSpinner";
import { SuggestedRemarksBar } from "./leadTypeVisuals";
import { storeAreaList, storeCourseList } from "../Redux/Slice";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import CommonDatePicker from "../Common/CommonDatePicker";
import CommonMuiDateTimePicker from "../Common/CommonMuiDateTimePicker";
import {
  BATCH_MODE_OPTIONS,
  BATCH_TYPE_OPTIONS,
  FloatingScoreOverlay,
  LEAD_TEMP_OPTIONS,
  TRAINING_MODE_OPTIONS,
  calculateLeadScore,
  useFloatingLeadScore,
} from "./leadTypeVisuals";

const AddNewLead = forwardRef(
  (
    {
      leadTypeOptions,
      allBranchesData,
      updateLeadItem,
      isReAssign = false,
      liveLeadItem,
      setActivePage,
      callgetLeadsApi,
    },
    ref,
  ) => {
    const dispatch = useDispatch();
    const navigate = useNavigate();
    const [buttonLoading, setButtonLoading] = useState(false);
    //region,course and area options
    const regionOptions = useSelector((state) => state.globalregionslist);
    const courseOptions = useSelector((state) => state.courselist);
    const areaOptions = useSelector((state) => state.arealist);

    //permissions
    const permissions = useSelector((state) => state.userpermissions);

    const [name, setName] = useState("");
    const [nameError, setNameError] = useState("");
    const [email, setEmail] = useState("");
    const [emailError, setEmailError] = useState("");
    const [duplicateEmail, setDuplicateEmail] = useState("");
    const [mobileCountryCode, setMobileCountryCode] = useState("");
    const [mobileCountry, setMobileCountry] = useState("in");
    const [mobile, setMobile] = useState("");
    const [duplicateMobile, setDuplicateMobile] = useState("");
    const [mobileError, setMobileError] = useState("");
    const [whatsAppCountryCode, setWhatsAppCountryCode] = useState("");
    const [whatsAppCountry, setWhatsAppCountry] = useState("in");
    const [whatsApp, setWhatsApp] = useState("");
    const [duplicateWhatsApp, setDuplicateWhatsApp] = useState("");
    const [whatsAppError, setWhatsAppError] = useState("");
    const [emailAndMobileValidation, setEmailAndMobileValidation] = useState({
      email: 0,
      mobile: 0,
      whatsApp: 0,
    });
    const [countryOptions, setCountryOptions] = useState([]);
    const [countryId, setCountryId] = useState(null);
    const [countryError, setCountryError] = useState("");
    const [stateOptions, setStateOptions] = useState([]);
    const [stateId, setStateId] = useState("");
    const [stateError, setStateError] = useState("");
    const [areaId, setAreaId] = useState(null);
    const [areaError, setAreaError] = useState("");
    const [areaSearchOptions, setAreaSearchOptions] = useState([]);
    const [areaSearchLoading, setAreaSearchLoading] = useState(false);
    const [areaSearchText, setAreaSearchText] = useState("");
    const [isAreaDropdownOpen, setIsAreaDropdownOpen] = useState(false);
    const areaSearchTimeoutRef = useRef(null);
    const areaSearchSeqRef = useRef(0);
    const [primaryCourse, setPrimaryCourse] = useState(null);
    const [primaryCourseError, setPrimaryCourseError] = useState("");
    const [courseSearchOptions, setCourseSearchOptions] = useState([]);
    const [courseSearchLoading, setCourseSearchLoading] = useState(false);
    const [courseSearchText, setCourseSearchText] = useState("");
    const [isCourseDropdownOpen, setIsCourseDropdownOpen] = useState(false);
    const courseSearchTimeoutRef = useRef(null);
    const courseSearchSeqRef = useRef(0);
    const [useMobileForWhatsApp, setUseMobileForWhatsApp] = useState(false);
    // New fields from Image 1
    const [leadSubSourceOptions, setLeadSubSourceOptions] = useState([]);
    const [leadSubSource, setLeadSubSource] = useState(null);
    const [leadSubSourceError, setLeadSubSourceError] = useState("");
    const [leadSubSourceLoading, setLeadSubSourceLoading] = useState(false);
    const [referralName, setReferralName] = useState("");
    const [preferredMode, setPreferredMode] = useState(null);
    const [preferredBranchId, setPreferredBranchId] = useState(null);
    const [preferredBranchError, setPreferredBranchError] = useState("");
    const [classroomBranchOptions, setClassroomBranchOptions] = useState([]);
    const [classroomBranchLoading, setClassroomBranchLoading] = useState(false);
    const [preferredBatch, setPreferredBatch] = useState(1);
    const [batchTimings, setBatchTimings] = useState(1);
    const [counsel, setCounsel] = useState("Not Given");
    const [counselType, setCounselType] = useState(null);
    const [counselTypeError, setCounselTypeError] = useState("");
    const [leadScore, setLeadScore] = useState("Auto");
    const [nextFollowupTime, setNextFollowupTime] = useState(null);
    const [addTodayFollowup, setAddTodayFollowup] = useState(false);

    const [primaryFees, setPrimaryFees] = useState("");
    const [primaryFeesError, setPrimaryFeesError] = useState("");
    const [isPrimaryCourseFocused, setIsPrimaryCourseFocused] = useState(false);
    const [isShowSecondaryCourse, setIsShowSecondaryCourse] = useState(false);
    const [secondaryCourse, setSecondaryCourse] = useState(null);
    const [secondaryFees, setSecondaryFees] = useState("");
    const [leadSource, setLeadSource] = useState(null);
    const [leadSourceError, setLeadSourceError] = useState("");
    const [leadStatusOptions, setLeadStatusOptions] = useState([
      {
        id: 1,
        name: "High",
      },
      {
        id: 2,
        name: "Medium",
      },
      {
        id: 3,
        name: "Low",
      },
      {
        id: 4,
        name: "Junk",
      },
      {
        id: 6,
        name: "Followup Stopped",
        is_active: 0,
      },
    ]);
    const [leadTemperature, setLeadTemperature] = useState(null);
    const [leadTemperatureError, setLeadTemperatureError] = useState(null);
    const [nxtFollowupDate, setNxtFollowupDate] = useState(null);
    const [nxtFollowupDateError, setNxtFollowupDateError] = useState("");
    const followUpStatusOptions = [
      { id: 1, name: "Hot Follow Up" },
      { id: 7, name: "Cold Follow Up" },
      { id: 8, name: "Interested" },
      { id: 9, name: "Only Enquiry" },
      { id: 10, name: "Hold" },
      { id: 11, name: "No Response" },
      { id: 6, name: "Others" },
    ];
    const [followUpStatusId, setFollowUpStatusId] = useState("");
    const [followUpStatusIdError, setFollowUpStatusIdError] = useState("");
    const [expectDateJoin, setExpectDateJoin] = useState(null);
    const [referralNameError, setReferralNameError] = useState("");
    const [preferredModeError, setPreferredModeError] = useState("");
    const [batchTimingsError, setBatchTimingsError] = useState("");
    const [preferredBatchError, setPreferredBatchError] = useState("");

    const [regionId, setRegionId] = useState(null);
    const [leadOwnerBranch, setLeadOwnerBranch] = useState(null);
    const [regionError, setRegionError] = useState("");
    const [branchOptions, setBranchOptions] = useState([]);
    const [defaultBranch, setDefaultBranch] = useState("");
    const [hasSetAssignmentDefaults, setHasSetAssignmentDefaults] =
      useState(false);
    const [assignedBranchId, setAssignedBranchId] = useState("");
    const [branchError, setBranchError] = useState("");
    //share and save modal usestates
    const [isOpenShareModal, setIsOpenShareModal] = useState(false);
    const [shareRegionId, setShareRegionId] = useState(null);
    const [shareRegionError, setShareRegionError] = useState("");
    const [shareBranchId, setShareBranchId] = useState(null);
    const [shareBranchError, setShareBranchError] = useState("");
    const [shareBranchOptions, setShareBranchOptions] = useState([]);
    const [shareAssignTo, setShareAssignTo] = useState("OPEN");
    const [shareAssignToError, setShareAssignToError] = useState("");
    const [shareUserOptions, setShareUserOptions] = useState([
      { id: "OPEN", name: "Open" },
    ]);
    const [shareUsersLoading, setShareUsersLoading] = useState(false);
    const [shareRegionManager, setShareRegionManager] = useState({
      id: null,
      view_id: null,
      name: "",
    });
    const [shareBranchManager, setShareBranchManager] = useState({
      id: null,
      view_id: null,
      name: "",
    });
    //response status usestates
    const communicationStatusOptions = [
      { id: 1, name: "Communicated" },
      { id: 2, name: "Not Communicated" },
    ];
    const [communicationStatus, setCommunicationStatus] = useState(null);
    const [communicationStatusError, setCommunicationStatusError] =
      useState("");
    const [contactMode, setContactMode] = useState(null);
    const [contactModeError, setContactModeError] = useState("");
    const [responseStatus, setResponseStatus] = useState(null);
    const [responseStatusError, setResponseStatusError] = useState(null);
    const [interestRate, setInterestRate] = useState(5);
    const [comments, setComments] = useState("");
    const [commentsError, setCommentsError] = useState("");
    const [remarksFocused, setRemarksFocused] = useState(false);
    const [validationTrigger, setValidationTrigger] = useState(false);

    //add course usestates
    const [isOpenAddCourseModal, setIsOpenAddCourseModal] = useState(false);
    const [courseName, setCourseName] = useState("");
    const [courseNameError, setCourseNameError] = useState("");
    const [addCourseLoading, setAddCourseLoading] = useState(false);
    //add area usestates
    const [isOpenAddAreaModal, setIsOpenAddAreaModal] = useState(false);
    const [areaName, setAreaName] = useState("");
    const [areaNameError, setAreaNameError] = useState("");
    const [partialMatchConfirm, setPartialMatchConfirm] = useState({
      open: false,
      type: "course",
      searchText: "",
      matches: [],
    });
    //assign lead
    const [saleUsers, setSaleUsers] = useState([]);
    const [assignExecutiveId, setAssignExecutiveId] = useState("");
    const [regionManager, setRegionManager] = useState({
      id: null,
      view_id: null,
      name: "",
    });
    const [branchManager, setBranchManager] = useState({
      id: null,
      view_id: null,
      name: "",
    });
    const [leadOwner, setLeadOwner] = useState({
      id: "",
      view_id: "",
      name: "",
    });
    //junk handle
    const [isPreviousJunk, setIsPreviousJunk] = useState(false);
    //loading
    const [loading, setLoading] = useState(false);
    // Action bar scroll animation
    const [showActionBar, setShowActionBar] = useState(true);
    const [lastScrollY, setLastScrollY] = useState(0);

    useEffect(() => {
      const handleScroll = (e) => {
        const currentScrollY = e.target.scrollTop || window.scrollY;
        if (currentScrollY > lastScrollY && currentScrollY > 20) {
          setShowActionBar(true);
        } else if (currentScrollY < lastScrollY) {
          setShowActionBar(false);
        }
        setLastScrollY(currentScrollY);
      };

      const drawerBody = document.querySelector(".ant-drawer-body");
      if (drawerBody) {
        drawerBody.addEventListener("scroll", handleScroll, { passive: true });
        return () => drawerBody.removeEventListener("scroll", handleScroll);
      } else {
        window.addEventListener("scroll", handleScroll, { passive: true });
        return () => window.removeEventListener("scroll", handleScroll);
      }
    }, [lastScrollY]);

    // useEffect(() => {
    //   const updatedOptions = leadStatusOptions.map((item) => ({
    //     ...item,
    //     is_active:
    //       item.id == 6
    //         ? false
    //         : (item.id == 4 || item.id == 5) && updateLeadItem
    //           ? false
    //           : item.is_active,
    //   }));

    //   setLeadStatusOptions(updatedOptions);
    // }, [updateLeadItem, isPreviousJunk]);

    useEffect(() => {
      const countries = Country.getAllCountries();
      const updateCountries = countries.map((c) => {
        return { ...c, id: c.isoCode };
      });
      setCountryOptions(updateCountries);

      setCountryId("IN");
      const stateList = State.getStatesOfCountry("IN");
      const updateSates = stateList.map((s) => {
        return { ...s, id: s.isoCode };
      });
      setStateOptions(updateSates);
      setTimeout(() => {
        setStateId("");
      }, 300);
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);
      setAssignExecutiveId(convertAsJson?.user_id);

      if (updateLeadItem || liveLeadItem) {
        if (!updateLeadItem) {
          getUserDetailsById();
        }
        setLeadOwner({
          id: convertAsJson?.user_id,
          view_id: convertAsJson?.view_user_id,
          name: convertAsJson?.user_name,
        });
      }
      fetchLeadDetails();
    }, []);

    useEffect(() => {
      if (!updateLeadItem && !liveLeadItem && !hasSetAssignmentDefaults) {
        if (
          name ||
          email ||
          mobile ||
          whatsApp ||
          leadSource ||
          primaryCourse ||
          assignedBranchId
        ) {
          const getLoginUserDetails = localStorage.getItem("loginUserDetails");
          const convertAsJson = JSON.parse(getLoginUserDetails);

          setAssignExecutiveId(convertAsJson?.user_id);
          setLeadOwner({
            id: convertAsJson?.user_id,
            view_id: convertAsJson?.view_user_id,
            name: convertAsJson?.user_name,
          });
          getUserDetailsById();
          setRegionError("");
          setHasSetAssignmentDefaults(true);
        }
      }
    }, [
      name,
      email,
      mobile,
      whatsApp,
      leadSource,
      primaryCourse,
      assignedBranchId,
      hasSetAssignmentDefaults,
      updateLeadItem,
      liveLeadItem,
    ]);

    const fetchLeadDetails = async () => {
      if (updateLeadItem) {
        setLoading(true);
        console.log("updateLeadItem", updateLeadItem);
        // setTimeout(() => {
        //   const drawerBody = document.querySelector(
        //     "#leadform_addlead_drawer .ant-drawer-body",
        //   );
        //   if (drawerBody) {
        //     drawerBody.scrollTo({
        //       top: 0,
        //       behavior: "smooth",
        //     });
        //   }
        // }, 300);

        let areasList = [];
        if (updateLeadItem.area_id) {
          try {
            const response = await getAllAreas({
              search: String(updateLeadItem.area_id),
            });
            areasList = response?.data?.data || [];
            setAreaSearchOptions(areasList);
          } catch (error) {
            areasList = [];
            console.log("response status error", error);
          }
        }
        setLeadOwner({
          id: updateLeadItem?.user_id,
          view_id: updateLeadItem?.view_user_id,
          name: updateLeadItem?.user_name,
        });
        setAssignExecutiveId(updateLeadItem?.lead_assigned_to_id);
        if (isReAssign) {
          getSaleUsersData(updateLeadItem?.assigned_branch_id || null);
        }
        // getSaleManagers(updateLeadItem?.lead_assigned_to_id);
        setName(updateLeadItem.name);
        setEmail(updateLeadItem.email);
        setDuplicateEmail(updateLeadItem.email);
        //mobile fetch
        setMobileCountryCode(
          updateLeadItem.phone_code ? updateLeadItem.phone_code : "",
        );
        const selected_mobile_country = getCountryFromDialCode(
          `+${updateLeadItem.phone_code ? updateLeadItem.phone_code : ""}`,
        );
        setMobileCountry(selected_mobile_country);
        setMobile(updateLeadItem.phone);
        setDuplicateMobile(updateLeadItem.phone);
        //whatsapp fetch
        setWhatsAppCountryCode(
          updateLeadItem.whatsapp_phone_code
            ? updateLeadItem.whatsapp_phone_code
            : "",
        );
        const selected_whatsapp_country = getCountryFromDialCode(
          `+${
            updateLeadItem.whatsapp_phone_code
              ? updateLeadItem.whatsapp_phone_code
              : ""
          }`,
        );
        setWhatsAppCountry(selected_whatsapp_country);
        setWhatsApp(updateLeadItem.whatsapp);
        setDuplicateWhatsApp(updateLeadItem.whatsapp);
        //----------
        setEmailAndMobileValidation({
          email: 1,
          mobile: 1,
          whatsApp: 1,
        });
        setCountryId(updateLeadItem.country);
        const stateList = State.getStatesOfCountry(updateLeadItem.country);
        const updateSates = stateList.map((s) => {
          return { ...s, id: s.isoCode };
        });
        setStateOptions(updateSates);
        setTimeout(() => {
          setStateId(updateLeadItem.state);
        }, 200);
        // setAreaId(parseInt(updateLeadItem.area_id));
        console.log("areaOptions", areasList);
        const findArea = areasList.find(
          (f) => f.name == updateLeadItem.area_id,
        );
        console.log("findArea", findArea);

        if (findArea) {
          setAreaId(parseInt(findArea.id));
          setAreaSearchText(findArea.name || "");
        } else {
          setAreaId(null);
          setAreaSearchText("");
        }

        setPrimaryCourse(updateLeadItem.primary_course_id);
        if (updateLeadItem.primary_course_id && updateLeadItem.primary_course) {
          setCourseSearchOptions([
            {
              id: updateLeadItem.primary_course_id,
              name: updateLeadItem.primary_course,
            },
          ]);
          setCourseSearchText(updateLeadItem.primary_course);
        }
        setPrimaryFees(updateLeadItem.primary_fees);
        setSecondaryCourse(updateLeadItem.secondary_course_id);
        setSecondaryFees(updateLeadItem.secondary_fees);
        setPreferredMode(updateLeadItem?.preferred_mode);
        setPreferredBranchId(updateLeadItem?.preferred_branch_id || null);
        if (updateLeadItem?.preferred_mode == 2) {
          fetchClassroomBranches();
        }
        setCounsel(updateLeadItem?.counsel || "Not Given");
        setCounselType(updateLeadItem?.counsel_type || null);
        setLeadSource(updateLeadItem.lead_type_id);
        getLeadSubSourceData(updateLeadItem.lead_type_id);
        // setLeadSubSource(updateLeadItem?.lead_sub_source);
        setLeadTemperature(updateLeadItem.lead_status_id);

        if (isReAssign) {
          setNxtFollowupDate(new Date());
          setFollowUpStatusId(1);
        } else {
          setNxtFollowupDate(updateLeadItem.next_follow_up_date);
          const followupStatusOptions = [
            { id: 5, name: "Sales Ready", color: "#dc2626" },
            { id: 1, name: "Highly Interested", color: "#f97316" },
            { id: 8, name: "Interested", color: "#eab308" },
            { id: 9, name: "Exploring", color: "#3b82f6" },
            { id: 10, name: "Not Responding", color: "#4b5563" },
          ];

          const findLeadActionId = followupStatusOptions.find(
            (f) =>
              f.name.toLowerCase() ===
              updateLeadItem?.lead_action_name?.toLowerCase(),
          );
          setFollowUpStatusId(findLeadActionId?.id || null);
        }
        setCommunicationStatus(updateLeadItem?.communication_status);
        setContactMode(updateLeadItem?.contact_mode);
        setCounsel(updateLeadItem?.counsel);
        setExpectDateJoin(updateLeadItem.expected_join_date);
        setRegionId(updateLeadItem.region_id);
        setLeadOwnerBranch(updateLeadItem?.branch_id);
        // getBranchesData(updateLeadItem.region_id);
        if (
          updateLeadItem.assigned_branch_id === null ||
          updateLeadItem.assigned_branch_id === undefined
        ) {
          setLoading(true);
          getBranchManagersData(updateLeadItem?.branch_id);
          setDefaultBranch(updateLeadItem.branch_id);
          setAssignedBranchId(updateLeadItem.branch_id);
        } else {
          setLoading(true);
          getBranchManagersData(updateLeadItem?.assigned_branch_id);
          setDefaultBranch(updateLeadItem.assigned_branch_id);
          setAssignedBranchId(updateLeadItem.assigned_branch_id);
        }
        setPreferredBatch(updateLeadItem?.preferred_batch ?? 1);
        setBatchTimings(updateLeadItem?.batch_timings ?? 1);
        setInterestRate(updateLeadItem?.interest_rate || 5);
        setComments(updateLeadItem.comments);
      } else if (liveLeadItem) {
        // --------------------live lead item-----------------------
        // setTimeout(() => {
        //   const drawerBody = document.querySelector(
        //     "#leadform_addlead_drawer .ant-drawer-body",
        //   );
        //   if (drawerBody) {
        //     drawerBody.scrollTo({
        //       top: 0,
        //       behavior: "smooth",
        //     });
        //   }
        // }, 300);
        console.log("liveLeadItem", liveLeadItem);
        setName(liveLeadItem.name);
        setEmail(liveLeadItem.email);
        setMobile(liveLeadItem.phone);
        setWhatsApp(liveLeadItem.phone);
        const isClassroom = Boolean(
          liveLeadItem?.training?.includes("Classroom"),
        );
        setPreferredMode(isClassroom ? 2 : 1);
        if (isClassroom) {
          fetchClassroomBranches();
          if (
            liveLeadItem?.is_direct_lead &&
            liveLeadItem?.preferred_branch_id
          ) {
            setPreferredBranchId(liveLeadItem.preferred_branch_id);
          }
        }
        if (liveLeadItem?.is_direct_lead) {
          const directSource = leadTypeOptions?.find(
            (item) =>
              String(item?.name || "")
                .trim()
                .toLowerCase() === "direct",
          );
          const directSourceId = directSource?.id || 3;
          setLeadSource(directSourceId);
          getLeadSubSourceData(directSourceId);
        } else {
          setLeadSource(4);
          // setLeadSubSource(
          //   liveLeadItem?.domain_origin?.includes("Google") ? 8 : 3,
          // );
          getLeadSubSourceData(4);
        }
        liveLeadEmailValidator(liveLeadItem.email, liveLeadItem.phone);
      }
    };

    useEffect(() => {
      if (!liveLeadItem?.id) return;

      const updateActivity = async () => {
        const getLoginUserDetails = localStorage.getItem("loginUserDetails");
        const convertAsJson = JSON.parse(getLoginUserDetails);
        const activityPayload = {
          user_id: convertAsJson?.user_id || "",
          lead_id: liveLeadItem.id,
          last_activity_at: formatToBackendIST(new Date()),
        };

        try {
          if (liveLeadItem?.is_direct_lead) {
            await updateDirectLeadActivity(activityPayload);
          } else {
            await updateWebsiteLeadActivity(activityPayload);
          }
        } catch (error) {
          console.error("Failed to update lead activity:", error);
        }
      };

      // Immediately update when lead becomes active
      updateActivity();

      // Then every 2 minutes
      const interval = setInterval(
        () => {
          updateActivity();
        },
        2 * 60 * 1000,
      );

      return () => {
        clearInterval(interval);
      };
    }, [liveLeadItem?.id]);

    const getUserDetailsById = async () => {
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);
      const payload = {
        keyword: convertAsJson?.view_user_id,
      };
      try {
        const response = await getUsers(payload);
        console.log("get user details response", response);
        const loginUserFullDetails = response?.data?.data?.data?.[0] ?? null;
        console.log("loginUserDetails", loginUserFullDetails);
        if (loginUserFullDetails) {
          setRegionId(loginUserFullDetails?.region_id);
          setLeadOwnerBranch(loginUserFullDetails?.branch_id);
          setAssignedBranchId(loginUserFullDetails?.branch_id);
          setBranchError("");
          setDefaultBranch(loginUserFullDetails?.branch_id);
          getBranchManagersData(loginUserFullDetails?.branch_id);
        }
      } catch (error) {
        console.log("get user by id error", error);
      }
    };

    const getBranchManagersData = async (branchId) => {
      // setLoading(true);
      const payload = {
        branch_id: branchId,
      };
      if (!branchId) {
        setRegionManager({ id: null, view_id: null, name: "" });
        setBranchManager({ id: null, view_id: null, name: "" });
        setLoading(false);
        return;
      }
      try {
        const response = await getBranchManagers(payload);
        console.log("get branch managers response", response);

        const branch_data = response?.data?.data[0];
        console.log("branch_data", branch_data);

        if (branch_data) {
          setRegionManager({
            id: branch_data?.regional_manager_id,
            view_id: branch_data?.regional_manager_view_user_id,
            name: branch_data?.regional_manager_name,
          });

          if (branch_data?.regional_manager_id?.startsWith("HUB")) {
            setBranchManager({ id: null, view_id: null, name: "" });
          } else {
            setBranchManager({
              id: branch_data?.branch_manager_id,
              view_id: branch_data?.branch_manager_view_user_id,
              name: branch_data?.branch_manager_name,
            });
          }
        }
      } catch (error) {
        console.log("get branch managers error", error);
      } finally {
        setLoading(false);
      }
    };

    const loadShareBranches = async (regId, autoSelectVirtual = true) => {
      if (!regId) {
        setShareBranchOptions([]);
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
            setShareBranchOptions(reordered);
          } else {
            setShareBranchOptions(branch_data);
            if (regId == 3 && autoSelectVirtual) {
              const virtualBranchId = branch_data[0]?.id || null;
              setShareBranchId(virtualBranchId);
              setShareBranchError("");
              if (virtualBranchId) {
                loadShareUsers(regId, virtualBranchId);
                loadShareBranchManagers(virtualBranchId);
              }
            }
          }
        } else {
          setShareBranchOptions([]);
        }
      } catch (err) {
        console.log("loadShareBranches error", err);
        setShareBranchOptions([]);
      }
    };

    const loadShareUsers = async (regId, brId) => {
      if (!regId || !brId) {
        setShareUserOptions([{ id: "OPEN", name: "Open" }]);
        return;
      }
      setShareUsersLoading(true);
      try {
        const res = await getUsersByTheirRole({
          region_id: regId,
          branch_id: brId,
          roles: [2],
        });
        const loginUser = JSON.parse(
          localStorage.getItem("loginUserDetails") || "{}",
        );
        const users = (res?.data?.data || []).filter(
          (u) => u.user_id !== loginUser?.user_id,
        );
        const formatted = users.map((u) => ({
          id: u.user_id,
          name: `${u.view_user_id ? `${u.view_user_id} - ` : ""}${u.user_name}`,
        }));
        setShareUserOptions([{ id: "OPEN", name: "Open" }, ...formatted]);
      } catch (err) {
        console.log("loadShareUsers error", err);
        setShareUserOptions([{ id: "OPEN", name: "Open" }]);
      } finally {
        setShareUsersLoading(false);
      }
    };

    const loadShareBranchManagers = async (brId) => {
      if (!brId) {
        setShareRegionManager({ id: null, view_id: null, name: "" });
        setShareBranchManager({ id: null, view_id: null, name: "" });
        return;
      }
      try {
        const res = await getBranchManagers({ branch_id: brId });
        const branch_data = res?.data?.data?.[0];
        if (branch_data) {
          setShareRegionManager({
            id: branch_data?.regional_manager_id || null,
            view_id: branch_data?.regional_manager_view_user_id || null,
            name: branch_data?.regional_manager_name || "",
          });
          if (branch_data?.regional_manager_id?.startsWith("HUB")) {
            setShareBranchManager({ id: null, view_id: null, name: "" });
          } else {
            setShareBranchManager({
              id: branch_data?.branch_manager_id || null,
              view_id: branch_data?.branch_manager_view_user_id || null,
              name: branch_data?.branch_manager_name || "",
            });
          }
        }
      } catch (err) {
        console.log("loadShareBranchManagers error", err);
      }
    };

    const openShareModal = async () => {
      let defaultReg = regionId;
      let defaultBr = leadOwnerBranch || defaultBranch || assignedBranchId;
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
          console.log("openShareModal user lookup error", err);
        }
      }
      setShareRegionId(defaultReg || null);
      setShareBranchId(defaultBr || null);
      setShareAssignTo("OPEN");
      setShareRegionError("");
      setShareBranchError("");
      setShareAssignToError("");
      setIsOpenShareModal(true);
      if (defaultReg) {
        loadShareBranches(defaultReg);
      }
      if (defaultReg && defaultBr) {
        loadShareUsers(defaultReg, defaultBr);
        loadShareBranchManagers(defaultBr);
      }
    };

    const liveLeadEmailValidator = async (liveLeadEmail, liveLeadPhone) => {
      const payload = {
        email: liveLeadEmail,
      };
      try {
        const response = await leadEmailAndMobileValidator(payload);
        console.log("lead email validator res", response);
        if (response?.data?.data === true) {
          setEmailError(" is already exist");
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            email: 0,
          }));
        } else {
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            email: 1,
          }));
        }
      } catch (error) {
        console.log("validation error", error);
      } finally {
        setTimeout(() => {
          liveLeadMobileValidator(liveLeadPhone);
        }, 300);
      }
    };

    const liveLeadMobileValidator = async (liveLeadPhone) => {
      const payload = {
        mobile: liveLeadPhone,
      };

      try {
        const response = await leadEmailAndMobileValidator(payload);
        console.log("lead mobile validator res", response);
        if (response?.data?.data === true) {
          setMobileError(" is already exist");
          setWhatsAppError(" is already exist");
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            mobile: 0,
            whatsApp: 0,
          }));
        } else {
          setMobileError("");
          setWhatsAppError("");
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            mobile: 1,
            whatsApp: 1,
          }));
        }
      } catch (error) {
        console.log("validation error", error);
      }
    };

    const fetchClassroomBranches = async () => {
      if (classroomBranchOptions.length > 0) return;
      setClassroomBranchLoading(true);
      try {
        const response = await getAllBranches();
        const branches = response?.data?.result || response?.data?.data || [];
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
        setClassroomBranchOptions(orderedBranches);
      } catch (error) {
        setClassroomBranchOptions([]);
        console.log("getAllBranches error", error);
      } finally {
        setClassroomBranchLoading(false);
      }
    };

    const getMatchBreakdown = (options, searchText) => {
      const normalized = String(searchText || "")
        .trim()
        .toLowerCase();
      if (!normalized) {
        return { exactMatches: [], partialMatches: [] };
      }
      const exactMatches = [];
      const partialMatches = [];
      (options || []).forEach((item) => {
        const itemName = String(item?.name || "")
          .trim()
          .toLowerCase();
        if (!itemName) return;
        if (itemName === normalized) {
          exactMatches.push(item);
        } else {
          partialMatches.push(item);
        }
      });
      return { exactMatches, partialMatches };
    };

    const areaMatchBreakdown = useMemo(
      () => getMatchBreakdown(areaSearchOptions, areaSearchText),
      [areaSearchOptions, areaSearchText],
    );

    const courseMatchBreakdown = useMemo(
      () => getMatchBreakdown(courseSearchOptions, courseSearchText),
      [courseSearchOptions, courseSearchText],
    );

    const handleClosePartialMatchModal = () => {
      setPartialMatchConfirm({
        open: false,
        type: "course",
        searchText: "",
        matches: [],
      });
    };

    const handleConfirmPartialMatchCreate = () => {
      const { type, searchText } = partialMatchConfirm;
      handleClosePartialMatchModal();
      const formattedText = capitalizeWords(searchText);
      if (type === "area") {
        setAreaName(formattedText);
        setAreaNameError("");
        setIsOpenAddAreaModal(true);
      } else {
        setCourseName(formattedText);
        setCourseNameError("");
        setIsOpenAddCourseModal(true);
      }
    };

    const handleAreaSearchInput = (event, value, reason) => {
      if (reason === "clear") {
        if (areaSearchTimeoutRef.current) {
          clearTimeout(areaSearchTimeoutRef.current);
        }
        areaSearchSeqRef.current++;
        setAreaSearchText("");
        setAreaSearchOptions([]);
        setAreaSearchLoading(false);
        return;
      }
      if (reason !== "input") return;
      if (areaId) {
        setAreaId(null);
      }
      const formattedValue = capitalizeWords(
        String(value || "").replace(/^\s+/, ""),
      );
      setAreaSearchText(formattedValue);
      if (areaSearchTimeoutRef.current) {
        clearTimeout(areaSearchTimeoutRef.current);
      }
      const trimmed = formattedValue.trim();
      if (!trimmed) {
        areaSearchSeqRef.current++;
        setAreaSearchOptions([]);
        setAreaSearchLoading(false);
        return;
      }
      setAreaSearchLoading(true);
      const seq = ++areaSearchSeqRef.current;
      areaSearchTimeoutRef.current = setTimeout(async () => {
        try {
          const response = await getAllAreas({ search: trimmed });
          if (seq !== areaSearchSeqRef.current) return;
          setAreaSearchOptions(response?.data?.data || []);
        } catch (error) {
          if (seq !== areaSearchSeqRef.current) return;
          setAreaSearchOptions([]);
          console.log("area search error", error);
        } finally {
          if (seq === areaSearchSeqRef.current) {
            setAreaSearchLoading(false);
          }
        }
      }, 350);
    };

    const handleCourseSearchInput = (event, value, reason) => {
      if (reason === "clear") {
        if (courseSearchTimeoutRef.current) {
          clearTimeout(courseSearchTimeoutRef.current);
        }
        courseSearchSeqRef.current++;
        setCourseSearchText("");
        setCourseSearchOptions([]);
        setCourseSearchLoading(false);
        return;
      }
      if (reason !== "input") return;
      if (primaryCourse) {
        setPrimaryCourse(null);
      }
      const formattedValue = capitalizeWords(
        String(value || "").replace(/^\s+/, ""),
      );
      setCourseSearchText(formattedValue);
      if (courseSearchTimeoutRef.current) {
        clearTimeout(courseSearchTimeoutRef.current);
      }
      const trimmed = formattedValue.trim();
      if (!trimmed) {
        courseSearchSeqRef.current++;
        setCourseSearchOptions([]);
        setCourseSearchLoading(false);
        return;
      }
      setCourseSearchLoading(true);
      const seq = ++courseSearchSeqRef.current;
      courseSearchTimeoutRef.current = setTimeout(async () => {
        try {
          const response = await getTechnologies({ name: trimmed });
          if (seq !== courseSearchSeqRef.current) return;
          setCourseSearchOptions(response?.data?.data || []);
        } catch (error) {
          if (seq !== courseSearchSeqRef.current) return;
          setCourseSearchOptions([]);
          console.log("course search error", error);
        } finally {
          if (seq === courseSearchSeqRef.current) {
            setCourseSearchLoading(false);
          }
        }
      }, 350);
    };

    const getCourseData = async (searchName = "") => {
      try {
        const response = await getTechnologies(
          searchName ? { name: searchName } : {},
        );
        const list = response?.data?.data || [];
        dispatch(storeCourseList(list));
        return list;
      } catch (error) {
        dispatch(storeCourseList([]));
        console.log("response status error", error);
        return [];
      }
    };

    const getAreasData = async (searchName = "") => {
      try {
        const response = await getAllAreas(
          searchName ? { search: searchName } : undefined,
        );
        const list = response?.data?.data || [];
        dispatch(storeAreaList(list));
        return list;
      } catch (error) {
        dispatch(storeAreaList([]));
        console.log("response status error", error);
        return [];
      }
    };

    const getSaleUsersData = async (branchId) => {
      setLoading(true);
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);

      const payload = {
        role: "SALE",
        ...(branchId && { branch_id: branchId }),
      };

      try {
        const response = await getUsersByRole(payload);

        const users = response?.data?.data?.data || [];

        if (branchId) {
          setSaleUsers(users);
        } else {
          // Get first 3 letters from logged-in user_id
          const loggedPrefix = convertAsJson?.user_id
            ?.substring(0, 3)
            ?.toUpperCase();

          // Filter users whose user_id starts with same 3 letters
          const filteredUsers = loggedPrefix
            ? users.filter((item) =>
                item?.user_id?.toUpperCase()?.startsWith(loggedPrefix),
              )
            : users;

          console.log("filtered sale users", filteredUsers);
          setSaleUsers(filteredUsers);
        }
      } catch (error) {
        setSaleUsers([]);
        console.log("get sale users error", error);
      } finally {
        setLoading(false);
      }
    };

    //onchange functions
    const handleCountry = (e) => {
      const value = e.target.value;
      console.log(value, countryOptions);
      setCountryId(value);
      setStateId("");
      setAreaId("");
      const selectedCountry = countryOptions.find((f) => f.id === value);
      console.log("selected country", value, selectedCountry);

      const stateList = State.getStatesOfCountry(selectedCountry.id);
      const updateSates = stateList.map((s) => {
        return { ...s, id: s.isoCode };
      });
      console.log(updateSates, "updateSates");
      setStateOptions(updateSates);
      if (validationTrigger) {
        setCountryError(selectValidator(value));
      }
    };

    const handleState = (e) => {
      const value = e.target.value;
      setStateId(value);
      if (validationTrigger) {
        setStateError(selectValidator(value));
      }
    };

    const getLeadSubSourceData = async (lead_source_id) => {
      setLeadSubSourceLoading(true);
      const payload = {
        category_id: lead_source_id,
      };
      try {
        const response = await getLeadSubCategory(payload);
        const sub_source_data = response?.data?.data || [];
        setLeadSubSourceOptions(sub_source_data);
      } catch (error) {
        setLeadSubSourceOptions([]);
        console.log("response status error", error);
      } finally {
        setLeadSubSourceLoading(false);
      }
    };

    const handleEmail = async (e) => {
      const value = e.target.value;
      setEmail(value);
      const emailValidate = emailValidator(value);

      setEmailError(emailValidate);

      if (
        permissions.includes("Add Lead With Existing Mobile Number") &&
        liveLeadItem == null
      ) {
        setEmailAndMobileValidation((prev) => ({
          ...prev,
          email: 1,
        }));
        return;
      }

      if (emailValidate) return;

      if (value == duplicateEmail) return;

      const payload = {
        email: value,
      };
      try {
        const response = await leadEmailAndMobileValidator(payload);
        console.log("lead email validator res", response);
        if (response?.data?.data === true) {
          setEmailError(" is already exist");
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            email: 0,
          }));
        } else {
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            email: 1,
          }));
        }
      } catch (error) {
        console.log("validation error", error);
      }
    };

    const handleMobileNumber = async (value, countryIso2) => {
      const cleanedMobile = value;
      console.log("cleanedMobile", cleanedMobile);
      setMobile(cleanedMobile);
      const activeCountry = countryIso2 || mobileCountry;
      if (useMobileForWhatsApp) {
        setWhatsAppCountry(activeCountry);
        setWhatsAppCountryCode(mobileCountryCode);
        handleWhatsAppNumber(cleanedMobile, activeCountry);
      }
      const mobileValidate = mobileValidator(cleanedMobile, activeCountry);

      setMobileError(mobileValidate);

      if (
        permissions.includes("Add Lead With Existing Mobile Number") &&
        liveLeadItem == null
      ) {
        setEmailAndMobileValidation((prev) => ({
          ...prev,
          mobile: 1,
        }));
        return;
      }
      if (mobileValidate) return;

      if (cleanedMobile == duplicateMobile) return;

      const payload = {
        mobile: cleanedMobile,
      };

      try {
        const response = await leadEmailAndMobileValidator(payload);
        console.log("lead mobile validator res", response);
        if (response?.data?.data === true) {
          setMobileError(" is already exist");
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            mobile: 0,
          }));
        } else {
          setMobileError("");
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            mobile: 1,
          }));
        }
      } catch (error) {
        console.log("validation error", error);
      }
    };

    const handleWhatsAppNumber = async (value, countryIso2) => {
      const cleanedMobile = value;
      setWhatsApp(cleanedMobile);
      const activeCountry = countryIso2 || whatsAppCountry;
      const whatsAppValidate = mobileValidator(cleanedMobile, activeCountry);

      setWhatsAppError(whatsAppValidate);
      if (
        permissions.includes("Add Lead With Existing Mobile Number") &&
        liveLeadItem == null
      ) {
        setEmailAndMobileValidation((prev) => ({
          ...prev,
          whatsApp: 1,
        }));
        return;
      }
      if (whatsAppValidate) return;

      if (cleanedMobile == duplicateWhatsApp) return;

      const payload = {
        mobile: cleanedMobile,
      };
      try {
        const response = await leadEmailAndMobileValidator(payload);
        console.log("lead mobile validator res", response);
        if (response?.data?.data === true) {
          setWhatsAppError(" is already exist");
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            whatsApp: 0,
          }));
        } else {
          setWhatsAppError("");
          setEmailAndMobileValidation((prev) => ({
            ...prev,
            whatsApp: 1,
          }));
        }
      } catch (error) {
        console.log("validation error", error);
      }
    };

    const handleCreateCourse = async () => {
      const courseValidate = addressValidator(courseName);

      setCourseNameError(courseValidate);

      if (courseValidate) return;

      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = getLoginUserDetails
        ? JSON.parse(getLoginUserDetails)
        : null;

      const payload = {
        course_name: courseName,
        price: 0,
        offer_price: 0,
        approval_status: "Pending",
        created_by: convertAsJson?.user_id || null,
        created_date: formatToBackendIST(new Date()),
      };
      setAddCourseLoading(true);

      try {
        await createTechnology(payload);
        CommonMessage("success", "Course Created");
        const createdName = courseName.trim();
        const updatedCourses = await getCourseData(createdName);
        const matchedCourse = updatedCourses.find(
          (c) =>
            String(c.name || "")
              .trim()
              .toLowerCase() === createdName.toLowerCase(),
        );
        if (matchedCourse) {
          setCourseSearchOptions((prev) => [
            matchedCourse,
            ...prev.filter((c) => c.id !== matchedCourse.id),
          ]);
          setPrimaryCourse(matchedCourse.id);
          setPrimaryCourseError("");
          setCourseSearchText(matchedCourse.name || "");
        }
        setAddCourseLoading(false);
        setIsOpenAddCourseModal(false);
        setCourseName("");
        setCourseNameError("");
      } catch (error) {
        setAddCourseLoading(false);
        CommonMessage(
          "error",
          error?.response?.data?.details ||
            "Something went wrong. Try again later",
        );
      }
    };

    const handleCreateArea = async () => {
      const areaValidate = addressValidator(areaName);

      setAreaNameError(areaValidate);

      if (areaValidate) return;

      const payload = {
        area_name: areaName,
      };
      setAddCourseLoading(true);

      try {
        await createArea(payload);
        CommonMessage("success", "Area Created");
        const createdAreaName = areaName.trim();
        const updatedAreas = await getAreasData(createdAreaName);
        const matchedArea = updatedAreas.find(
          (a) =>
            String(a.name || "")
              .trim()
              .toLowerCase() === createdAreaName.toLowerCase(),
        );
        if (matchedArea) {
          setAreaSearchOptions((prev) => [
            matchedArea,
            ...prev.filter((a) => a.id !== matchedArea.id),
          ]);
          setAreaId(matchedArea.id);
          setAreaError("");
          setAreaSearchText(matchedArea.name || "");
        }
        setAddCourseLoading(false);
        setIsOpenAddAreaModal(false);
        setAreaName("");
        setAreaNameError("");
      } catch (error) {
        setAddCourseLoading(false);
        CommonMessage(
          "error",
          error?.response?.data?.details ||
            "Something went wrong. Try again later",
        );
      }
    };

    //save lead
    useImperativeHandle(ref, () => ({
      handleSubmit,
    }));

    const handleSubmit = async (saveType) => {
      console.log(
        assignedBranchId,
        defaultBranch,
        "checkkk",
        "leadOwner",
        leadOwner.id,
      );

      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);
      setValidationTrigger(true);

      const nameValidate = nameValidator(name);
      let emailValidate = emailValidator(email);
      let mobileValidate = mobileValidator(mobile, mobileCountry);
      let whatsAppValidate = mobileValidator(whatsApp, whatsAppCountry);
      const countryValidate = selectValidator(countryId);
      const stateValidate = selectValidator(stateId);
      const cityValidate = selectValidator(areaId);
      const leadSourceValidate = selectValidator(leadSource);
      const referralNameValidate =
        leadSource == 6 ? addressValidator(referralName) : "";
      const regionIdValidate = selectValidator(regionId);
      const primaryCourseValidate = selectValidator(primaryCourse);
      const primaryFeesValidate = selectValidator(Number(primaryFees));
      const branchValidate = "";
      const preferredModeValidate = selectValidator(preferredMode);
      const preferredBranchValidate =
        preferredMode == 2 ? selectValidator(preferredBranchId) : "";
      const batchTimingsValidate = selectValidator(batchTimings);
      const preferredBatchValidate = selectValidator(preferredBatch);
      const counselTypeValidate =
        !hasScreeningSaved &&
        !isReAssign &&
        communicationStatus == 1 &&
        (counsel === "Given" || counsel === "Demo Scheduled")
          ? selectValidator(counselType)
          : "";
      const communicationStatusValidate =
        !hasScreeningSaved && !isReAssign
          ? selectValidator(communicationStatus)
          : "";
      const contactModeValidate =
        !hasScreeningSaved && !isReAssign ? selectValidator(contactMode) : "";
      const responseStatusValidate = "";
      const leadTemperatureValidate =
        !hasScreeningSaved && !isReAssign && communicationStatus == 1
          ? selectValidator(leadTemperature)
          : "";
      const followUpStatusIdValidate = "";
      const nxtFollowupDateValidate =
        leadTemperature == 6
          ? ""
          : communicationStatus && contactMode != 6
            ? selectValidator(nxtFollowupDate)
            : "";
      const commentsValidate = addressValidator(comments);
      if (email && emailAndMobileValidation.email == 0) {
        emailValidate = " is already exist";
      }
      if (mobile && emailAndMobileValidation.mobile == 0) {
        mobileValidate = " is already exist";
      }
      if (whatsApp && emailAndMobileValidation.whatsApp == 0) {
        whatsAppValidate = " is already exist";
      }
      console.log("emailValidate", emailValidate);
      // if (
      //   nameValidate ||
      //   emailValidate ||
      //   mobileValidate ||
      //   whatsAppValidate ||
      //   countryValidate ||
      //   stateValidate ||
      //   cityValidate
      // ) {
      //   const container = document.getElementById("leadform_basicinfo_heading");
      //   container.scrollIntoView({
      //     behavior: "smooth",
      //   });
      // }
      setNameError(nameValidate);
      setEmailError(emailValidate);
      setMobileError(mobileValidate);
      setWhatsAppError(whatsAppValidate);
      setCountryError(countryValidate);
      setStateError(stateValidate);
      setAreaError(cityValidate);
      setLeadSourceError(leadSourceValidate);
      setReferralNameError(referralNameValidate);
      // setLeadSubSourceError(leadSubSourceValidate);
      setPrimaryCourseError(primaryCourseValidate);
      setPrimaryFeesError(primaryFeesValidate);
      setPreferredModeError(preferredModeValidate);
      setBatchTimingsError(batchTimingsValidate);
      setPreferredBatchError(preferredBatchValidate);
      setCommunicationStatusError(communicationStatusValidate);
      setContactModeError(contactModeValidate);
      setResponseStatusError(responseStatusValidate);
      setLeadTemperatureError(leadTemperatureValidate);
      setFollowUpStatusIdError(followUpStatusIdValidate);
      setNxtFollowupDateError(nxtFollowupDateValidate);
      setRegionError(regionIdValidate);
      setBranchError(branchValidate);
      setPreferredBranchError(preferredBranchValidate);
      setCounselTypeError(counselTypeValidate);
      setCommentsError(commentsValidate);

      if (
        nameValidate ||
        emailValidate ||
        mobileValidate ||
        whatsAppValidate ||
        countryValidate ||
        stateValidate ||
        cityValidate ||
        leadSourceValidate ||
        referralNameValidate ||
        primaryCourseValidate ||
        primaryFeesValidate ||
        preferredModeValidate ||
        preferredBranchValidate ||
        batchTimingsValidate ||
        preferredBatchValidate ||
        counselTypeValidate ||
        communicationStatusValidate ||
        contactModeValidate ||
        responseStatusValidate ||
        leadTemperatureValidate ||
        followUpStatusIdValidate ||
        nxtFollowupDateValidate ||
        regionIdValidate ||
        branchValidate ||
        commentsValidate
      ) {
        console.log({
          nameValidate,
          emailValidate,
          mobileValidate,
          whatsAppValidate,
          countryValidate,
          stateValidate,
          cityValidate,
          leadSourceValidate,
          primaryCourseValidate,
          primaryFeesValidate,
          contactModeValidate,
          responseStatusValidate,
          leadTemperatureValidate,
          followUpStatusIdValidate,
          nxtFollowupDateValidate,
          regionIdValidate,
          branchValidate,
          commentsValidate,
        });

        setTimeout(() => {
          const errorElements = Array.from(
            document.querySelectorAll(
              ".Mui-error input, .Mui-error .MuiSelect-select, .Mui-error textarea, .common_singledatepicker_error input, .commontextarea_error, .common_antdmultiselectfield_error input",
            ),
          );

          const firstErrorElement = errorElements.find((el) => {
            if (el.type === "hidden") return false;
            if (el.tabIndex < 0 && !el.classList.contains("MuiSelect-select"))
              return false;
            if (el.classList.contains("MuiSelect-nativeInput")) return false;
            if (
              el.classList.contains("MuiSelect-select") &&
              el.closest(".MuiInputAdornment-root")
            ) {
              return false;
            }
            return true;
          });

          if (firstErrorElement) {
            firstErrorElement.focus();
            firstErrorElement.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
          }
        }, 100);

        return;
      }

      if (leadSubSourceLoading) {
        CommonMessage("warning", "Please wait until all fields are set.");
        return;
      }

      if (saveType === "ShareModal") {
        openShareModal();
        return;
      }

      if (saveType === "ShareConfirm") {
        const regErr = selectValidator(shareRegionId);
        const brErr = selectValidator(shareBranchId);
        const assignErr = selectValidator(shareAssignTo);
        setShareRegionError(regErr);
        setShareBranchError(brErr);
        setShareAssignToError(assignErr);
        if (regErr || brErr || assignErr) {
          return;
        }
      }

      console.log("success");
      // return;
      //-----------------
      setButtonLoading(true);

      const today = new Date();

      const getArea =
        areaSearchOptions.find((f) => f.id == areaId) ||
        areaOptions.find((f) => f.id == areaId);

      const payload = {
        ...(updateLeadItem && { lead_id: updateLeadItem.id }),
        user_id: leadOwner.id,
        assigned_executive_id: assignExecutiveId,
        name: name,
        phone_code: mobileCountryCode,
        phone: mobile,
        whatsapp_phone_code: whatsAppCountryCode,
        whatsapp: whatsApp,
        email: email,
        country: countryId,
        state: stateId,
        district: getArea?.name || "",
        primary_course_id: primaryCourse,
        primary_fees: primaryFees ? primaryFees : 0,
        price_category: priceCategory(primaryFees),
        secondary_course_id: secondaryCourse,
        secondary_fees: secondaryFees ? secondaryFees : 0,
        preferred_mode: preferredMode,
        preferred_branch_id: preferredMode == 2 ? preferredBranchId : null,
        preferred_batch: preferredBatch,
        batch_track_id: batchTimings,
        counsel: communicationStatus == 1 ? counsel : "Not Given",
        counsel_type:
          communicationStatus == 1 &&
          (counsel === "Given" || counsel === "Demo Scheduled")
            ? counselType
            : null,
        domain_origin:
          updateLeadItem && updateLeadItem.domain_origin
            ? updateLeadItem.domain_origin
            : liveLeadItem && liveLeadItem.domain_origin
              ? liveLeadItem.domain_origin
              : "Direct",
        lead_type_id: leadSource,
        lead_status_id:
          communicationStatus == 1
            ? leadTemperature
            : contactMode == 6
              ? 4
              : null,
        lead_sub_source: null,
        referral_name: referralName,
        lead_action_id: null,
        is_today_followup: addTodayFollowup
          ? formatToBackendIST(new Date())
          : null,
        // ...(updateLeadItem && {
        //   is_previous_junk:
        //     isPreviousJunk && leadTemperature != 4 && leadTemperature != 5,
        // }),
        is_previous_junk: false,
        communication_status: communicationStatus ? communicationStatus : null,
        contact_mode: contactMode ? contactMode : null,
        response_status: null,
        interest_rate: interestRate,
        next_follow_up_date: nxtFollowupDate
          ? formatToBackendIST(nxtFollowupDate)
          : null,
        next_follow_up_time: nextFollowupTime
          ? formatToBackendIST(nextFollowupTime)
          : null,
        lead_score: leadScoreResult.totalScore,
        expected_join_date:
          communicationStatus == 1 && expectDateJoin
            ? formatToBackendIST(expectDateJoin)
            : null,
        region_id: regionId,
        branch_id: leadOwnerBranch,
        comments: comments,
        ...(isReAssign && isReAssign == true
          ? { is_reentry: true }
          : { is_reentry: false }),
        created_date: formatToBackendIST(today),
        updated_date: formatToBackendIST(today),
        updated_by: convertAsJson?.user_id,
        is_manager: permissions.includes("Add Lead With Existing Mobile Number")
          ? true
          : false,
        assigned_manager_id:
          saveType === "ShareConfirm"
            ? shareRegionManager.id
            : regionManager.id,
        branch_manager_id:
          saveType === "ShareConfirm"
            ? shareBranchManager.id
            : branchManager.id,
        consigned_id:
          saveType === "ShareConfirm" ? convertAsJson?.user_id : null,
        assigned_to:
          saveType === "ShareConfirm"
            ? shareAssignTo === "OPEN"
              ? null
              : shareAssignTo
            : convertAsJson?.user_id,
        assigned_branch_id:
          saveType === "ShareConfirm"
            ? shareBranchId
            : leadOwnerBranch || defaultBranch || assignedBranchId,
        is_shared: saveType === "ShareConfirm",
        direct_lead_id: liveLeadItem?.is_direct_lead ? liveLeadItem.id : null,
      };

      console.log("add leadd payload", payload);
      if (updateLeadItem && isReAssign == false) {
        //---------------lead update--------------
        try {
          await updateLead(payload);
          CommonMessage("success", "Lead updated");
          setTimeout(() => {
            formReset();
          }, 300);
        } catch (error) {
          console.log("lead create error", error);
          setButtonLoading(false);
          CommonMessage(
            "error",
            error?.response?.data?.details ||
              "Something went wrong. Try again later",
          );
        }
      } else if (isReAssign) {
        //---------------lead re-assign--------------
        const isBranchChanged =
          defaultBranch == assignedBranchId ? false : true;

        const today = new Date();
        const reEntryPayload = {
          lead_ids: [updateLeadItem?.id],
          assign_date: formatToBackendIST(today),
          next_follow_up_date: formatToBackendIST(nxtFollowupDate),
          next_followup_time: nextFollowupTime
            ? formatToBackendIST(nextFollowupTime)
            : null,
          today_followup_date: addTodayFollowup
            ? formatToBackendIST(new Date())
            : null,
          assigned_to: assignExecutiveId,
          updated_by: convertAsJson?.user_id,
          is_branch_changed: isBranchChanged ? 1 : 0,
          assigned_manager: isBranchChanged ? regionManager.id : null,
          branch_manager_id: isBranchChanged ? branchManager.id : null,
          assigned_branch_id: assignedBranchId,
        };

        try {
          await leadReEntry(reEntryPayload);
          CommonMessage("success", "Lead Assigned");
          setTimeout(() => {
            formReset(true, true);
          }, 300);
        } catch (error) {
          console.log("lead create error", error);
          setButtonLoading(false);
          CommonMessage(
            "error",
            error?.response?.data?.details ||
              "Something went wrong. Try again later",
          );
        }
      } else {
        //---------------lead create--------------
        // if (leadTemperature == 4 || leadTemperature == 5) {
        //   handleMoveLiveLeadToJunk(saveType);
        //   return;
        // }
        try {
          await createLead(payload);
          CommonMessage(
            "success",
            saveType === "ShareConfirm"
              ? "Lead shared successfully"
              : "Lead created",
          );
          if (saveType === "ShareConfirm") {
            setIsOpenShareModal(false);
          }
          setTimeout(async () => {
            if (liveLeadItem) {
              await handleAssignLiveLead();
            }
            formReset(true, saveType === "ShareConfirm");
          }, 300);
        } catch (error) {
          console.log("lead create error", error);
          setButtonLoading(false);
          CommonMessage(
            "error",
            error?.response?.data?.details ||
              "Something went wrong. Try again later",
          );
        }
      }
    };

    const handleAssignLiveLead = async () => {
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);

      const payload = {
        user_id: convertAsJson?.user_id,
        lead_id: liveLeadItem?.id,
        is_converted: true,
      };

      try {
        if (liveLeadItem?.is_direct_lead) {
          await assignDirectLead(payload);
          window.dispatchEvent(new Event("refreshDirectLeads"));
        } else {
          await assignLiveLead(payload);
        }
      } catch (error) {
        console.log("assign live lead error", error);
      } finally {
        setTimeout(() => {
          if (
            liveLeadItem.is_assign_lead &&
            liveLeadItem.is_assign_lead == true
          ) {
            handleUpdateLiveLeadStatus();
          }
        }, 300);
      }
    };

    const handleUpdateLiveLeadStatus = async () => {
      const payload = {
        lead_id: liveLeadItem.id,
      };
      try {
        await updateLiveLeadStatus(payload);
      } catch (error) {
        console.log("livelead update status error", error);
      }
    };

    const formReset = (isSuccess = false, isReAssign = false) => {
      const isCancel = !isSuccess;
      if (updateLeadItem) {
        callgetLeadsApi(false, isCancel, isReAssign);
      } else if (liveLeadItem) {
        callgetLeadsApi(false, isCancel, isReAssign);
      } else if (isSuccess) {
        console.log("form reset", isReAssign);
        callgetLeadsApi(true, isCancel, isReAssign);
      }
      setValidationTrigger(false);
      setName("");
      setNameError("");
      setEmail("");
      setDuplicateEmail("");
      setEmailError("");
      setMobileCountry("in");
      setMobileCountryCode("");
      setWhatsAppCountry("in");
      setWhatsAppCountryCode("");
      setMobile("");
      setDuplicateMobile("");
      setMobileError("");
      setWhatsApp("");
      setDuplicateWhatsApp("");
      setWhatsAppError("");
      setEmailAndMobileValidation({
        email: 0,
        mobile: 0,
        whatsApp: 0,
      });
      setCountryId("IN");
      const stateList = State.getStatesOfCountry("IN");
      const updateSates = stateList.map((s) => {
        return { ...s, id: s.isoCode };
      });
      setCountryError("");
      setStateOptions(updateSates);
      setStateId("");
      setStateError("");
      setAreaId(null);
      setAreaError("");
      setPrimaryCourse(null);
      setPrimaryCourseError("");
      setPrimaryFees("");
      setPrimaryFeesError("");
      setIsShowSecondaryCourse(false);
      setSecondaryCourse(null);
      setSecondaryFees("");
      setLeadSource(null);
      setLeadSourceError("");
      setLeadTemperature(null);
      setLeadTemperatureError("");
      setNxtFollowupDate(null);
      setNxtFollowupDateError("");
      setCommunicationStatus(null);
      setCommunicationStatusError("");
      setContactMode(null);
      setContactModeError("");
      setResponseStatus(null);
      setResponseStatusError("");
      setAssignExecutiveId(leadOwner.id);
      setAssignedBranchId("");
      setDefaultBranch("");
      setBranchError("");
      setHasSetAssignmentDefaults(false);
      setIsOpenShareModal(false);
      setShareRegionId(null);
      setShareRegionError("");
      setShareBranchId(null);
      setShareBranchError("");
      setShareBranchOptions([]);
      setShareAssignTo("OPEN");
      setShareAssignToError("");
      setShareUserOptions([{ id: "OPEN", name: "Open" }]);
      setShareRegionManager({ id: null, view_id: null, name: "" });
      setShareBranchManager({ id: null, view_id: null, name: "" });
      // getUserDetailsById();
      // setAssignExecutiveError("");
      setExpectDateJoin(null);
      setRegionError("");
      setComments("");
      setCommentsError("");
      setLeadSubSource(null);
      setLeadSubSourceError("");
      setReferralName("");
      setReferralNameError("");
      setPreferredMode(null);
      setPreferredModeError("");
      setPreferredBranchId(null);
      setPreferredBranchError("");
      setPreferredBatch(1);
      setPreferredBatchError("");
      setBatchTimings(1);
      setBatchTimingsError("");
      setCounsel("Not Given");
      setCounselType(null);
      setCounselTypeError("");
      setUseMobileForWhatsApp(false);
      setAreaSearchOptions([]);
      setAreaSearchText("");
      setCourseSearchOptions([]);
      setCourseSearchText("");
      setLeadScore(null);
      setNextFollowupTime(null);
      setAddTodayFollowup(false);
      setFollowUpStatusId("");
      setFollowUpStatusIdError("");
      setInterestRate(5);
      setButtonLoading(false);
    };

    const hasScreeningSaved = Boolean(
      updateLeadItem?.communication_status_id ||
      updateLeadItem?.lead_history_id ||
      (updateLeadItem?.completed_followup_count != null &&
        updateLeadItem?.completed_followup_count != 0),
    );

    const { floatingScores, triggerFloatingScore } = useFloatingLeadScore();
    const leadScoreResult = useMemo(
      () =>
        calculateLeadScore({
          communicationStatus,
          contactMode,
          counsel,
          counselType,
          leadTemperature,
        }),
      [communicationStatus, contactMode, counsel, counselType, leadTemperature],
    );

    const SectionHeader = ({ title }) => {
      const parts = title.split(". ");
      const number = parts[0];
      const rawText = parts.slice(1).join(". ");
      const cleanText = rawText.replace(/\s*\(Mandatory\)\s*/i, "").trim();

      return (
        <div className="addnewlead_section_header">
          <div className="addnewlead_section_header_left">
            <div className="addnewlead_card_heading_circleicon">{number}</div>
            <span
              className={
                cleanText.includes("Basic Information")
                  ? "addnewlead_basicinfo_card_headings"
                  : "addnewlead_card_headings"
              }
            >
              {cleanText || number}
            </span>
          </div>
          {/* {isMandatory && (
            <span className="addnewlead_mandatory_pill">Mandatory</span>
          )} */}
        </div>
      );
    };

    const cardStyle = {
      background: "#fff",
      padding: "16px 12px",
      borderRadius: "10px",
      border: "1px solid #e2e8f0",
      boxShadow: "rgba(0, 0, 0, 0.04) 0px 1px 3px",
      marginBottom: "14px",
    };

    if (loading) {
      return (
        <div
          style={{
            minHeight: "100%",
            padding: "24px",
            fontFamily: "'Inter', sans-serif",
            margin: "-24px",
          }}
        >
          <div
            style={{
              background: "#fff",
              padding: "24px",
              borderRadius: "8px",
              height: "100%",
            }}
          >
            <Skeleton active paragraph={{ rows: 15 }} />
          </div>
        </div>
      );
    }

    return (
      <div
        style={{
          minHeight: "100%",
          padding: "24px",
          fontFamily: "'Inter', sans-serif",
          margin: "-24px",
        }}
      >
        {liveLeadItem && (
          <div
            style={{
              background: "#f8fafc",
              border: "1px dashed #cbd5e1",
              borderRadius: "8px",
              padding: "12px 16px",
              marginBottom: "16px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                marginBottom: "12px",
                gap: "8px",
              }}
            >
              <div
                style={{
                  width: "6px",
                  height: "14px",
                  background: "#3b82f6",
                  borderRadius: "4px",
                }}
              ></div>
              <span
                style={{ fontSize: "13px", fontWeight: 600, color: "#1e293b" }}
              >
                {liveLeadItem?.is_direct_lead
                  ? "Direct Lead Details"
                  : "Live Lead Details"}
              </span>
            </div>

            <Row gutter={[16, 8]}>
              {(liveLeadItem?.is_direct_lead
                ? [
                    { label: "Name", value: liveLeadItem?.name || "-" },
                    { label: "Mobile", value: liveLeadItem?.phone || "-" },
                    { label: "Email", value: liveLeadItem?.email || "-" },
                    {
                      label: "Course",
                      value: liveLeadItem?.course
                        ? Number(liveLeadItem.with_ai) === 1
                          ? `${liveLeadItem.course} (With AI)`
                          : liveLeadItem.course
                        : "-",
                    },
                    { label: "Mode", value: liveLeadItem?.training || "-" },
                    {
                      label: "Region",
                      value: liveLeadItem?.region_name || "-",
                    },
                    {
                      label: "Branch",
                      value: liveLeadItem?.branch_name || "-",
                    },
                    {
                      label: "Preferred Branch",
                      value: liveLeadItem?.preferred_branch_name || "-",
                    },
                    {
                      label: "Source",
                      value: liveLeadItem?.how_do_you_know_acte || "-",
                    },
                    {
                      label: "Batch Type",
                      value: liveLeadItem?.batch_timing_name || "-",
                    },
                    {
                      label: "Batch Mode",
                      value: liveLeadItem?.batch_type_name || "-",
                    },
                    {
                      label: "Enquiry Type",
                      value: liveLeadItem?.enquiry_type || "-",
                    },
                    {
                      label: "Purpose",
                      value: liveLeadItem?.prupose_of_doing_course || "-",
                    },
                  ]
                : [
                    { label: "Name", value: liveLeadItem?.name || "-" },
                    { label: "Email", value: liveLeadItem?.email || "-" },
                    { label: "Mobile", value: liveLeadItem?.phone || "-" },
                    { label: "Location", value: liveLeadItem?.location || "-" },
                    { label: "Course", value: liveLeadItem?.course || "-" },
                    { label: "Training", value: liveLeadItem?.training || "-" },
                    {
                      label: "Enrollment Timeline",
                      value: liveLeadItem?.enrollment_timeline || "-",
                    },
                    {
                      label: "Comments",
                      value: liveLeadItem?.comments || "-",
                      span: 16,
                    },
                  ]
              ).map((item, index) => (
                <Col xs={24} sm={12} md={item.span || 8} key={index}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span
                      style={{
                        fontSize: "12px",
                        color: "#64748b",
                        width: liveLeadItem?.is_direct_lead ? "105px" : "70px",
                        flexShrink: 0,
                      }}
                    >
                      {item.label}:
                    </span>
                    <span
                      style={{
                        fontSize: "13px",
                        color: "#1e293b",
                        fontWeight: 500,
                        flex: 1,
                        minWidth: 0,
                      }}
                    >
                      {item.value}
                    </span>
                  </div>
                </Col>
              ))}
            </Row>
          </div>
        )}

        <Row gutter={[12, 12]}>
          <Col xs={24} md={12} xl={7} style={{ display: "flex" }}>
            <div
              style={{
                ...cardStyle,
                ...(isReAssign
                  ? {
                      background: "#eff6ff",
                      pointerEvents: "none",
                      opacity: 0.8,
                    }
                  : {}),
                width: "100%",
              }}
            >
              <SectionHeader title="1. Basic Information (Mandatory)" />
              <div style={{ marginBottom: "26px" }}>
                <CommonInputField
                  label="Candidate Name"
                  required={true}
                  value={name}
                  startAdornment={
                    <InputAdornment
                      position="start"
                      sx={{ mr: "8px", color: "#64748b" }}
                    >
                      <FiUser size={14} />
                    </InputAdornment>
                  }
                  onChange={(e) => {
                    setName(e.target.value);
                    if (validationTrigger)
                      setNameError(nameValidator(e.target.value));
                  }}
                  error={nameError}
                  height={"35px"}
                  labelFontSize={"11.5px"}
                  errorFontSize={"9px"}
                />
              </div>
              <div style={{ marginBottom: "26px" }}>
                <PhoneWithCountry
                  label="Mobile Number"
                  onChange={handleMobileNumber}
                  selectedCountry={mobileCountry}
                  countryCode={(code) => setMobileCountryCode(code)}
                  onCountryChange={(iso2) => {
                    setMobileCountry(iso2);
                    if (useMobileForWhatsApp) {
                      setWhatsAppCountry(iso2);
                      handleWhatsAppNumber(mobile, iso2);
                    }
                  }}
                  value={mobile}
                  error={mobileError}
                  errorFontSize={"9px"}
                  height={"34px"}
                  labelFontSize={"11.5px"}
                  countrySelectPadding={"6px 0px 8px 8px"}
                  countryFlagSize={20}
                  disabled={
                    Boolean(liveLeadItem?.is_direct_lead) ||
                    (isReAssign
                      ? true
                      : permissions.includes("Edit Lead Mobile Number")
                        ? false
                        : updateLeadItem
                          ? true
                          : false)
                  }
                />
              </div>
              <div style={{ marginBottom: "26px" }}>
                <PhoneWithCountry
                  label="WhatsApp Number"
                  onChange={(val, iso2) => {
                    if (useMobileForWhatsApp) {
                      setUseMobileForWhatsApp(false);
                    }
                    handleWhatsAppNumber(val, iso2);
                  }}
                  selectedCountry={whatsAppCountry}
                  countryCode={(code) => setWhatsAppCountryCode(code)}
                  onCountryChange={(iso2) => {
                    if (useMobileForWhatsApp) {
                      setUseMobileForWhatsApp(false);
                    }
                    setWhatsAppCountry(iso2);
                  }}
                  value={whatsApp}
                  error={whatsAppError}
                  errorFontSize={"9px"}
                  height={"34px"}
                  labelFontSize={"11.5px"}
                  countrySelectPadding={"6px 0px 8px 8px"}
                  countryFlagSize={20}
                  disabled={
                    Boolean(liveLeadItem?.is_direct_lead) ||
                    (isReAssign
                      ? true
                      : permissions.includes("Edit Lead Mobile Number")
                        ? false
                        : updateLeadItem
                          ? true
                          : false)
                  }
                  endAdornment={
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        const isDisabled =
                          Boolean(liveLeadItem?.is_direct_lead) ||
                          (isReAssign
                            ? true
                            : permissions.includes("Edit Lead Mobile Number")
                              ? false
                              : Boolean(updateLeadItem));
                        if (isDisabled) return;
                        const nextChecked = !useMobileForWhatsApp;
                        setUseMobileForWhatsApp(nextChecked);
                        if (nextChecked) {
                          setWhatsAppCountry(mobileCountry);
                          setWhatsAppCountryCode(mobileCountryCode);
                          handleWhatsAppNumber(mobile, mobileCountry);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "5px",
                        padding: "0 9px",
                        marginLeft: "4px",
                        height: "32px",
                        borderLeft: "1px solid #e2e8f0",
                        backgroundColor: useMobileForWhatsApp
                          ? "#ecfdf5"
                          : "#f8fafc",
                        borderTopRightRadius: "4px",
                        borderBottomRightRadius: "4px",
                        cursor:
                          Boolean(liveLeadItem?.is_direct_lead) ||
                          isReAssign ||
                          (!permissions.includes("Edit Lead Mobile Number") &&
                            updateLeadItem)
                            ? "not-allowed"
                            : "pointer",
                        userSelect: "none",
                        flexShrink: 0,
                        transition: "background-color 0.15s ease",
                      }}
                    >
                      <FiPhone
                        size={12}
                        color={useMobileForWhatsApp ? "#15803d" : "#475569"}
                      />
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: useMobileForWhatsApp ? 600 : 500,
                          color: useMobileForWhatsApp ? "#15803d" : "#475569",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Same
                      </span>
                    </div>
                  }
                />
              </div>
              <div style={{ marginBottom: "26px" }}>
                <CommonInputField
                  label="Email"
                  required={true}
                  value={email}
                  startAdornment={
                    <InputAdornment
                      position="start"
                      sx={{ mr: "8px", color: "#64748b" }}
                    >
                      <FiMail size={14} />
                    </InputAdornment>
                  }
                  onChange={handleEmail}
                  error={emailError}
                  disabled={Boolean(liveLeadItem?.is_direct_lead)}
                  height={"35px"}
                  labelFontSize={"11.5px"}
                  errorFontSize={"9px"}
                />
              </div>
              <div style={{ marginBottom: "26px" }}>
                <CommonSelectField
                  label="Country"
                  required={true}
                  onChange={handleCountry}
                  options={countryOptions}
                  value={countryId}
                  error={countryError}
                  height={"35px"}
                  labelFontSize={"11.5px"}
                  errorFontSize={"9px"}
                  startAdornment={
                    <InputAdornment
                      position="start"
                      sx={{ mr: "8px", color: "#64748b" }}
                    >
                      <FiGlobe size={14} />
                    </InputAdornment>
                  }
                />
              </div>
              <div style={{ marginBottom: "26px" }}>
                <CommonSelectField
                  label="State"
                  value={stateId}
                  onChange={handleState}
                  options={stateOptions}
                  error={stateError}
                  required={true}
                  height={"35px"}
                  labelFontSize={"11.5px"}
                  errorFontSize={"9px"}
                  startAdornment={
                    <InputAdornment
                      position="start"
                      sx={{ mr: "8px", color: "#64748b" }}
                    >
                      <HiOutlineBuildingOffice2 size={15} />
                    </InputAdornment>
                  }
                />
              </div>
              <div style={{ marginBottom: "0px" }}>
                <CommonSelectField
                  label="Area"
                  placeholder="Type to search for an area"
                  startAdornment={
                    <InputAdornment
                      position="start"
                      sx={{ mr: "8px", color: "#64748b" }}
                    >
                      <FiMapPin size={14} />
                    </InputAdornment>
                  }
                  onChange={(e) => {
                    if (e.target.value === "__ADD_AREA__") {
                      const trimmed = areaSearchText.trim();
                      if (!trimmed) return;
                      if (areaMatchBreakdown.exactMatches.length > 0) {
                        CommonMessage(
                          "error",
                          `Area "${trimmed}" already exists. Please select it from the list.`,
                        );
                        return;
                      }
                      if (areaMatchBreakdown.partialMatches.length > 0) {
                        setPartialMatchConfirm({
                          open: true,
                          type: "area",
                          searchText: trimmed,
                          matches: areaMatchBreakdown.partialMatches,
                        });
                        return;
                      }
                      setAreaName(capitalizeWords(trimmed));
                      setAreaNameError("");
                      setIsOpenAddAreaModal(true);
                      return;
                    }
                    setAreaId(e.target.value);
                    if (e.target.value) {
                      setAreaSearchText(e.target.option?.name || "");
                    } else {
                      setAreaSearchText("");
                      setAreaSearchOptions([]);
                    }
                    if (validationTrigger) {
                      setAreaError(selectValidator(e.target.value));
                    }
                  }}
                  inputValue={areaSearchText}
                  onInputChange={handleAreaSearchInput}
                  open={isAreaDropdownOpen && Boolean(areaSearchText.trim())}
                  onOpen={() => setIsAreaDropdownOpen(true)}
                  onClose={() => setIsAreaDropdownOpen(false)}
                  filterOptions={(options) => options}
                  loading={areaSearchLoading}
                  options={[
                    ...(areaSearchText.trim()
                      ? [
                          {
                            id: "__ADD_AREA__",
                            name: `Add "${areaSearchText.trim()}"`,
                            subLabel: "Not in list · Add as new area",
                            isAddAction: true,
                            position: "top",
                            matchCounts: !areaSearchLoading
                              ? {
                                  exact: areaMatchBreakdown.exactMatches.length,
                                  partial:
                                    areaMatchBreakdown.partialMatches.length,
                                }
                              : undefined,
                          },
                        ]
                      : []),
                    ...(areaSearchLoading
                      ? [
                          {
                            id: "__AREA_LOADING__",
                            name: "Searching areas...",
                            isHint: true,
                          },
                        ]
                      : areaSearchOptions.length > 0
                        ? areaSearchOptions
                        : [
                            {
                              id: "__AREA_HINT__",
                              name: areaSearchText.trim()
                                ? "No matching areas found"
                                : "Start typing to search",
                              isHint: true,
                            },
                          ]),
                  ]}
                  value={areaId}
                  error={areaError}
                  required={true}
                  height={"35px"}
                  labelFontSize={"11.5px"}
                  errorFontSize={"9px"}
                  labelMarginTop={"-0.4px"}
                />
              </div>
            </div>
          </Col>
          <Col xs={24} md={12} xl={7} style={{ display: "flex" }}>
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  ...cardStyle,
                  ...(isReAssign
                    ? {
                        background: "#eff6ff",
                        pointerEvents: "none",
                        opacity: 0.8,
                      }
                    : {}),
                  marginBottom: "12px",
                }}
              >
                <SectionHeader title="2. Lead Source" />
                <div style={{ marginBottom: "14px" }}>
                  <CommonSelectField
                    label="Lead Source"
                    required={true}
                    value={leadSource}
                    onChange={(e) => {
                      const value = e.target.value;
                      setLeadSource(value);
                      if (value != 6) {
                        setReferralNameError("");
                      }
                      if (validationTrigger) {
                        setLeadSourceError(selectValidator(value));
                      }
                    }}
                    options={leadTypeOptions}
                    error={leadSourceError}
                    height={"35px"}
                    labelFontSize={"11.5px"}
                    errorFontSize={"9px"}
                    labelMarginTop={"0px"}
                    disableClearable={false}
                    disabled={liveLeadItem}
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{ mr: "8px", color: "#64748b" }}
                      >
                        <FiCompass size={14} />
                      </InputAdornment>
                    }
                  />
                </div>

                {/* <div style={{ marginBottom: "22px" }}>
                  <CommonSelectField
                    label="Lead Sub Source"
                    required={
                      leadSource == 2 ||
                      leadSource == 3 ||
                      leadSource == null ||
                      leadSource == ""
                        ? false
                        : true
                    }
                    onChange={(e) => {
                      setLeadSubSource(e.target.value);
                      if (validationTrigger) {
                        setLeadSubSourceError(selectValidator(e.target.value));
                      }
                    }}
                    options={leadSubSourceOptions?.map((item) => ({
                      id: item.sub_category_id,
                      name: item.sub_category,
                    }))}
                    value={leadSubSource}
                    error={leadSubSourceError}
                    disabled={
                      leadSource == 2 ||
                      leadSource == 3 ||
                      leadSource == 6 ||
                      liveLeadItem
                    }
                    disableClearable={false}
                    height={"35px"}
                    labelFontSize={"11.5px"}
                    errorFontSize={"9px"}
                    labelMarginTop={"0px"}
                    loading={leadSubSourceLoading}
                  />
                </div> */}

                {/* <div style={{ marginBottom: "22px" }}>
                  <CommonSelectField
                    label="Region"
                    required={false}
                    onChange={(e) => {
                      setRegionId(e.target.value);
                      // getBranchesData(e.target.value);
                      if (validationTrigger) {
                        setRegionError(selectValidator(e.target.value));
                      }
                    }}
                    options={regionOptions}
                    value={regionId}
                    error={regionError}
                    height={"35px"}
                    labelFontSize={"11.5px"}
                    errorFontSize={"9px"}
                    labelMarginTop={"0px"}
                    disabled={true}
                  />
                </div> */}

                {leadSource == 6 && (
                  <div style={{ marginBottom: "0px" }}>
                    <CommonInputField
                      label="Referral Name"
                      required={true}
                      value={referralName}
                      onChange={(e) => {
                        setReferralName(e.target.value);
                        if (validationTrigger) {
                          setReferralNameError(
                            addressValidator(e.target.value),
                          );
                        }
                      }}
                      error={referralNameError}
                      placeholder="Enter referral name"
                      height={"35px"}
                      labelFontSize={"11.5px"}
                      errorFontSize={"9px"}
                      startAdornment={
                        <InputAdornment
                          position="start"
                          sx={{ mr: "8px", color: "#64748b" }}
                        >
                          <FiUserPlus size={14} />
                        </InputAdornment>
                      }
                    />
                  </div>
                )}
              </div>

              <div
                style={{
                  ...cardStyle,
                  flex: 1,
                  ...(isReAssign
                    ? {
                        background: "#eff6ff",
                        pointerEvents: "none",
                        opacity: 0.8,
                      }
                    : {}),
                }}
              >
                <SectionHeader title="3. Course Requirement" />
                <div style={{ marginBottom: "21px" }}>
                  <CommonSelectField
                    label="Primary Course"
                    placeholder="Type to search for a course"
                    value={primaryCourse}
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{ mr: "8px", color: "#64748b" }}
                      >
                        <FiBookOpen size={14} />
                      </InputAdornment>
                    }
                    onChange={(e) => {
                      if (e.target.value === "__ADD_COURSE__") {
                        const trimmed = courseSearchText.trim();
                        if (!trimmed) return;
                        if (courseMatchBreakdown.exactMatches.length > 0) {
                          CommonMessage(
                            "error",
                            `Course "${trimmed}" already exists. Please select it from the list.`,
                          );
                          return;
                        }
                        if (courseMatchBreakdown.partialMatches.length > 0) {
                          setPartialMatchConfirm({
                            open: true,
                            type: "course",
                            searchText: trimmed,
                            matches: courseMatchBreakdown.partialMatches,
                          });
                          return;
                        }
                        setCourseName(capitalizeWords(trimmed));
                        setCourseNameError("");
                        setIsOpenAddCourseModal(true);
                        return;
                      }
                      setPrimaryCourse(e.target.value);
                      if (e.target.value) {
                        setCourseSearchText(e.target.option?.name || "");
                      } else {
                        setCourseSearchText("");
                        setCourseSearchOptions([]);
                      }
                      if (validationTrigger) {
                        setPrimaryCourseError(selectValidator(e.target.value));
                      } else {
                        setPrimaryCourseError("");
                      }

                      if (!e.target.value) {
                        setPrimaryFees("");
                        if (validationTrigger) {
                          setPrimaryFeesError(selectValidator(0));
                        } else {
                          setPrimaryFeesError("");
                        }
                      }
                    }}
                    inputValue={courseSearchText}
                    onInputChange={handleCourseSearchInput}
                    open={
                      isCourseDropdownOpen && Boolean(courseSearchText.trim())
                    }
                    onOpen={() => setIsCourseDropdownOpen(true)}
                    onClose={() => setIsCourseDropdownOpen(false)}
                    filterOptions={(options) => options}
                    loading={courseSearchLoading}
                    options={[
                      ...(courseSearchText.trim()
                        ? [
                            {
                              id: "__ADD_COURSE__",
                              name: `Add "${courseSearchText.trim()}"`,
                              subLabel: "Not in list · Add as new course",
                              isAddAction: true,
                              position: "top",
                              matchCounts: !courseSearchLoading
                                ? {
                                    exact:
                                      courseMatchBreakdown.exactMatches.length,
                                    partial:
                                      courseMatchBreakdown.partialMatches
                                        .length,
                                  }
                                : undefined,
                            },
                          ]
                        : []),
                      ...(courseSearchLoading
                        ? [
                            {
                              id: "__COURSE_LOADING__",
                              name: "Searching courses...",
                              isHint: true,
                            },
                          ]
                        : courseSearchOptions.length > 0
                          ? courseSearchOptions
                          : [
                              {
                                id: "__COURSE_HINT__",
                                name: courseSearchText.trim()
                                  ? "No matching courses found"
                                  : "Start typing to search",
                                isHint: true,
                              },
                            ]),
                    ]}
                    error={primaryCourseError}
                    required={true}
                    height={"35px"}
                    labelFontSize={"11.5px"}
                    errorFontSize={"9px"}
                    labelMarginTop={"-0.4px"}
                    disableClearable={false}
                  />
                </div>

                <div style={{ marginBottom: "21px" }}>
                  <CommonInputField
                    label="Fees"
                    required={true}
                    value={primaryFees}
                    type={"number"}
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{ mr: "8px", color: "#64748b" }}
                      >
                        <BiRupee size={15} />
                      </InputAdornment>
                    }
                    onChange={(e) => {
                      setPrimaryFees(e.target.value);
                      if (validationTrigger) {
                        setPrimaryFeesError(
                          selectValidator(Number(e.target.value)),
                        );
                      } else {
                        setPrimaryFeesError("");
                      }
                    }}
                    error={primaryFeesError}
                    height={"35px"}
                    labelFontSize={"11.5px"}
                    errorFontSize={"9px"}
                    disabled={!primaryCourse}
                  />
                </div>

                <div style={{ marginBottom: "22px" }}>
                  <CommonSelectField
                    label="Training Mode"
                    required={true}
                    value={preferredMode}
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{ mr: "8px", color: "#64748b" }}
                      >
                        <FiMonitor size={14} />
                      </InputAdornment>
                    }
                    onChange={(e) => {
                      const modeVal = e.target.value;
                      setPreferredMode(modeVal);
                      if (validationTrigger) {
                        setPreferredModeError(selectValidator(modeVal));
                      }
                      if (modeVal == 2) {
                        fetchClassroomBranches();
                      } else {
                        setPreferredBranchId(null);
                        setPreferredBranchError("");
                      }
                    }}
                    options={TRAINING_MODE_OPTIONS}
                    error={preferredModeError}
                    height={"35px"}
                    labelFontSize={"11.5px"}
                    errorFontSize={"9px"}
                    labelMarginTop={"0px"}
                    disabled={liveLeadItem}
                  />
                </div>

                {preferredMode == 2 && (
                  <div style={{ marginBottom: "22px" }}>
                    <CommonSelectField
                      label="Branch"
                      required={true}
                      value={preferredBranchId}
                      startAdornment={
                        <InputAdornment
                          position="start"
                          sx={{ mr: "8px", color: "#64748b" }}
                        >
                          <FiMapPin size={14} />
                        </InputAdornment>
                      }
                      onChange={(e) => {
                        setPreferredBranchId(e.target.value);
                        if (validationTrigger) {
                          setPreferredBranchError(
                            selectValidator(e.target.value),
                          );
                        }
                      }}
                      options={classroomBranchOptions}
                      loading={classroomBranchLoading}
                      error={preferredBranchError}
                      height={"35px"}
                      labelFontSize={"11.5px"}
                      errorFontSize={"9px"}
                      labelMarginTop={"0px"}
                    />
                  </div>
                )}

                <div style={{ marginBottom: "22px" }}>
                  <CommonSelectField
                    label="Batch Type"
                    required={true}
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{ mr: "8px", color: "#64748b" }}
                      >
                        <FiCalendar size={14} />
                      </InputAdornment>
                    }
                    onChange={(e) => {
                      setBatchTimings(e.target.value);
                      if (validationTrigger) {
                        setBatchTimingsError(selectValidator(e.target.value));
                      }
                    }}
                    options={BATCH_TYPE_OPTIONS}
                    value={batchTimings}
                    error={batchTimingsError}
                    height={"35px"}
                    labelFontSize={"11.5px"}
                    errorFontSize={"9px"}
                    labelMarginTop={"0px"}
                  />
                </div>

                <div style={{ marginBottom: "0px" }}>
                  <CommonSelectField
                    label="Batch Mode"
                    required={true}
                    startAdornment={
                      <InputAdornment
                        position="start"
                        sx={{ mr: "8px", color: "#64748b" }}
                      >
                        <FiLayers size={14} />
                      </InputAdornment>
                    }
                    onChange={(e) => {
                      setPreferredBatch(e.target.value);
                      if (validationTrigger) {
                        setPreferredBatchError(selectValidator(e.target.value));
                      }
                    }}
                    options={BATCH_MODE_OPTIONS}
                    value={preferredBatch}
                    error={preferredBatchError}
                    height={"35px"}
                    labelFontSize={"11.5px"}
                    errorFontSize={"9px"}
                    labelMarginTop={"0px"}
                  />
                </div>
              </div>
            </div>
          </Col>
          <Col xs={24} lg={24} xl={10} style={{ display: "flex" }}>
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  ...cardStyle,
                  ...(hasScreeningSaved || isReAssign
                    ? {
                        background: "#eff6ff",
                        pointerEvents: "none",
                        opacity: 0.8,
                      }
                    : {}),
                  flex: 1,
                  padding: "0px",
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {/* Header matching Reference Image */}
                <div
                  style={{
                    padding: "10px 14px",
                    // borderBottom: "1px solid #f1f5f9",
                    // background: "#fafbfc",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      minWidth: 0,
                    }}
                  >
                    <div
                      className="addnewlead_card_heading_circleicon"
                      style={{
                        marginBottom: 0,
                        width: "22px",
                        height: "22px",
                        fontSize: "11px",
                      }}
                    >
                      4
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        className="addnewlead_card_headings"
                        style={{ fontSize: "13px" }}
                      >
                        Screening
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      padding: "2px 9px",
                      borderRadius: "999px",
                      border: "1px solid #e2e8f0",
                      background: "#ffffff",
                      fontSize: "10.5px",
                      fontWeight: 600,
                      color: "#475569",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Lead Score{" "}
                    <span
                      style={{
                        color: leadScoreResult.band.color,
                        fontWeight: 700,
                      }}
                    >
                      {leadScoreResult.totalScore} / 100
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div style={{ padding: "12px 14px", flex: 1 }}>
                  {/* 1. Communication (1-tap select) */}
                  <div style={{ marginBottom: "11px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "5px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: "#1e293b",
                        }}
                      >
                        Communication{" "}
                        <span style={{ color: "#ef4444" }}>*</span>
                      </span>
                      <span style={{ fontSize: "10px", color: "#94a3b8" }}>
                        1-tap select
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: "6px" }}>
                      {communicationStatusOptions.map((opt) => {
                        const active =
                          String(communicationStatus) === String(opt.id);
                        const isDisabled =
                          updateLeadItem?.completed_followup_count != null &&
                          updateLeadItem?.completed_followup_count != 0;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isDisabled}
                            className={`adm_filter_pill ${active ? "active" : ""}`}
                            onClick={(e) => {
                              const value = active ? null : opt.id;
                              if (value) {
                                triggerFloatingScore(e, "comm", {
                                  communicationStatus: value,
                                  contactMode: null,
                                  counsel: "Not Given",
                                  counselType: null,
                                  leadTemperature: null,
                                });
                              }
                              setCommunicationStatus(value);
                              setContactMode(null);
                              setResponseStatus(null);
                              setResponseStatusError("");
                              setCounsel("Not Given");
                              setCounselType(null);
                              setCounselTypeError("");
                              setLeadTemperature(null);
                              setLeadTemperatureError("");
                              setFollowUpStatusId(null);
                              setFollowUpStatusIdError("");
                              setNxtFollowupDate(null);
                              setNextFollowupTime(null);
                              setAddTodayFollowup(false);
                              setExpectDateJoin(null);
                              setComments(comments == "Junk" ? "" : comments);
                              if (validationTrigger) {
                                setCommunicationStatusError(
                                  selectValidator(value),
                                );
                              } else {
                                setCommunicationStatusError("");
                              }
                              if (value && validationTrigger) {
                                setContactModeError(selectValidator(null));
                                setResponseStatusError("");
                                setLeadTemperatureError(
                                  value == 1 ? selectValidator(null) : "",
                                );
                                setFollowUpStatusIdError("");
                                setNxtFollowupDateError(selectValidator(null));
                              } else {
                                setContactModeError("");
                                setResponseStatusError("");
                                setLeadTemperatureError("");
                                setNxtFollowupDateError("");
                              }
                            }}
                            style={{
                              flex: 1,
                              justifyContent: "center",
                              padding: "5px 10px",
                              "--pill-color":
                                Number(opt.id) === 2 ? "#ea580c" : "#059669",
                              ...(isDisabled
                                ? { opacity: 0.55, cursor: "not-allowed" }
                                : active
                                  ? { cursor: "pointer" }
                                  : {}),
                            }}
                          >
                            {opt.icon}
                            <span>{opt.name}</span>
                          </button>
                        );
                      })}
                    </div>
                    {communicationStatusError && (
                      <div
                        style={{
                          fontSize: "10px",
                          color: "#d32f2f",
                          marginTop: "4px",
                        }}
                      >
                        Communication {communicationStatusError}
                      </div>
                    )}
                  </div>

                  {/* 2. Mode / Reason */}
                  <div style={{ marginBottom: "11px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "5px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: "#1e293b",
                        }}
                      >
                        {communicationStatus == 2
                          ? "Non-Communication Reason"
                          : "Communication Mode"}
                        <span style={{ color: "#ef4444" }}> *</span>
                      </span>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "8px",
                      }}
                    >
                      {(communicationStatus == 2
                        ? [
                            {
                              id: 5,
                              name: "RNR/Ringing",
                              icon: <FiPhoneIncoming size={13} />,
                              color: "#d97706",
                            },
                            {
                              id: 8,
                              name: "Switched Off",
                              icon: <FiPower size={13} />,
                              color: "#64748b",
                            },
                            {
                              id: 9,
                              name: "Busy",
                              icon: <FiPhoneMissed size={13} />,
                              color: "#ea580c",
                            },
                            {
                              id: 10,
                              name: "Call Back",
                              icon: <FiPhoneForwarded size={13} />,
                              color: "#0284c7",
                            },
                            {
                              id: 6,
                              name: "Data Incorrect",
                              icon: <FiAlertTriangle size={13} />,
                              color: "#dc2626",
                            },
                          ]
                        : [
                            {
                              id: 1,
                              name: "Phone Call",
                              icon: <FiPhoneCall size={13} />,
                              color: "#2563eb",
                            },
                            {
                              id: 2,
                              name: "WhatsApp",
                              icon: <FaWhatsapp size={14} />,
                              color: "#16a34a",
                            },
                            {
                              id: 7,
                              name: "Direct",
                              icon: <FiUserCheck size={13} />,
                              color: "#7c3aed",
                            },
                          ]
                      ).map((opt) => {
                        const active = String(contactMode) === String(opt.id);
                        const isDisabled =
                          (updateLeadItem?.completed_followup_count != null &&
                            updateLeadItem?.completed_followup_count != 0) ||
                          !communicationStatus;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={isDisabled}
                            className={`adm_filter_pill ${active ? "active" : ""}`}
                            onClick={(e) => {
                              const value = opt.id;
                              const isNotCommReason = [5, 8, 9, 10].includes(
                                Number(value),
                              );
                              triggerFloatingScore(e, "mode", {
                                communicationStatus,
                                contactMode: value,
                                counsel:
                                  isNotCommReason || value == 6
                                    ? "Not Given"
                                    : counsel,
                                counselType:
                                  isNotCommReason || value == 6
                                    ? null
                                    : counselType,
                                leadTemperature: value == 6 ? 4 : null,
                              });
                              setContactMode(value);
                              if ([5, 8, 9, 10].includes(Number(value))) {
                                setComments(comments == "Junk" ? "" : comments);
                                setLeadTemperature(null);
                                setLeadTemperatureError("");
                                setFollowUpStatusId(null);
                                setFollowUpStatusIdError("");
                                setCounsel("Not Given");
                                setCounselType(null);
                                setCounselTypeError("");
                                setResponseStatus(null);
                                setResponseStatusError("");
                                setExpectDateJoin(null);
                              } else if (value == 6) {
                                setLeadTemperature(4);
                                setLeadTemperatureError("");
                                setFollowUpStatusId(null);
                                setFollowUpStatusIdError("");
                                setNxtFollowupDate(null);
                                setNxtFollowupDateError("");
                                setNextFollowupTime(null);
                                setCounsel("Not Given");
                                setCounselType(null);
                                setCounselTypeError("");
                                setResponseStatus(null);
                                setResponseStatusError("");
                                setComments("Junk");
                                setExpectDateJoin(null);
                              } else {
                                setComments(comments == "Junk" ? "" : comments);
                                setResponseStatus(null);
                                setResponseStatusError("");
                                setLeadTemperature(null);
                                setLeadTemperatureError("");
                                setFollowUpStatusId(null);
                                setFollowUpStatusIdError("");
                              }
                              if (validationTrigger) {
                                setContactModeError(selectValidator(value));
                              }
                            }}
                            style={{
                              "--pill-color": opt.color || "#4f46e5",
                              ...(isDisabled
                                ? { opacity: 0.55, cursor: "not-allowed" }
                                : {}),
                            }}
                          >
                            {opt.icon}
                            <span>{opt.name}</span>
                          </button>
                        );
                      })}
                    </div>
                    {contactModeError && (
                      <div
                        style={{
                          fontSize: "10px",
                          color: "#d32f2f",
                          marginTop: "4px",
                        }}
                      >
                        {communicationStatus == 2 ? "Reason" : "Mode"}{" "}
                        {contactModeError}
                      </div>
                    )}
                  </div>

                  {/* 3. Counselling & Conditional Counselling Efficiency (Communicated only) */}
                  {communicationStatus != 2 && (
                    <div style={{ marginBottom: "11px" }}>
                      <div style={{ marginBottom: "5px" }}>
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "#1e293b",
                          }}
                        >
                          Counselling{" "}
                          <span style={{ color: "#ef4444" }}>*</span>
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "6px" }}>
                        {[
                          { id: "Given", name: "Given" },
                          { id: "Not Given", name: "Not Given" },
                          { id: "Demo Scheduled", name: "Demo Scheduled" },
                        ].map((opt) => {
                          const active = counsel === opt.id;
                          const isDisabled =
                            [5, 8, 9, 10].includes(Number(contactMode)) ||
                            contactMode == 6 ||
                            responseStatus == "Not-Received" ||
                            !communicationStatus;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={isDisabled}
                              className={`adm_filter_pill ${active ? "active" : ""}`}
                              onClick={(e) => {
                                const val = opt.id;
                                triggerFloatingScore(e, "counsel", {
                                  communicationStatus,
                                  contactMode,
                                  counsel: val,
                                  counselType:
                                    val === "Not Given" ? null : counselType,
                                  leadTemperature,
                                });
                                setCounsel(val);
                                if (val === "Not Given") {
                                  setCounselType(null);
                                  setCounselTypeError("");
                                }
                              }}
                              style={{
                                flex: 1,
                                justifyContent: "center",
                                padding: "5px 10px",
                                "--pill-color": "#4f46e5",
                                ...(isDisabled
                                  ? { opacity: 0.55, cursor: "not-allowed" }
                                  : {}),
                              }}
                            >
                              {opt.name}
                            </button>
                          );
                        })}
                      </div>

                      {(counsel === "Given" ||
                        counsel === "Demo Scheduled") && (
                        <div style={{ marginTop: "8px" }}>
                          <div style={{ marginBottom: "5px" }}>
                            <span
                              style={{
                                fontSize: "11px",
                                fontWeight: 600,
                                color: "#1e293b",
                              }}
                            >
                              Counselling Efficiency{" "}
                              <span style={{ color: "#ef4444" }}>*</span>
                            </span>
                          </div>
                          <div style={{ display: "flex", gap: "6px" }}>
                            {[
                              {
                                id: "Excellent",
                                label: "Excellent",
                                color: "#15803d",
                                bg: "#dcfce7",
                                icon: <FiAward size={13} />,
                              },
                              {
                                id: "Good",
                                label: "Good",
                                color: "#1d4ed8",
                                bg: "#dbeafe",
                                icon: <FiThumbsUp size={13} />,
                              },
                              {
                                id: "Poor",
                                label: "Poor",
                                color: "#b91c1c",
                                bg: "#fee2e2",
                                icon: <FiThumbsDown size={13} />,
                              },
                            ].map((opt) => {
                              const active = counselType === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  className={`adm_filter_pill ${active ? "active" : ""}`}
                                  onClick={(e) => {
                                    triggerFloatingScore(e, "counselType", {
                                      communicationStatus,
                                      contactMode,
                                      counsel,
                                      counselType: opt.id,
                                      leadTemperature,
                                    });
                                    setCounselType(opt.id);
                                    if (validationTrigger) {
                                      setCounselTypeError("");
                                    }
                                  }}
                                  style={{
                                    flex: 1,
                                    justifyContent: "center",
                                    "--pill-color": opt.color,
                                  }}
                                >
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      color: active ? "#ffffff" : opt.color,
                                    }}
                                  >
                                    {opt.icon}
                                  </span>
                                  <span>{opt.label}</span>
                                </button>
                              );
                            })}
                          </div>
                          {counselTypeError && (
                            <div
                              style={{
                                fontSize: "10px",
                                color: "#d32f2f",
                                marginTop: "4px",
                              }}
                            >
                              Counselling Efficiency {counselTypeError}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {communicationStatus != 2 && (
                    <>
                      {/* 4. Lead Temperature (Colored Pills) */}
                      <div style={{ marginBottom: "11px" }}>
                        <div style={{ marginBottom: "5px" }}>
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#1e293b",
                            }}
                          >
                            Lead Temperature{" "}
                            <span style={{ color: "#ef4444" }}>*</span>
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "10px",
                          }}
                        >
                          {(contactMode == 6
                            ? LEAD_TEMP_OPTIONS
                            : LEAD_TEMP_OPTIONS.filter((opt) => opt.id !== 4)
                          ).map((opt) => {
                            const active =
                              String(leadTemperature) === String(opt.id);
                            const isDisabled =
                              [5, 8, 9, 10].includes(Number(contactMode)) ||
                              contactMode == 6 ||
                              !communicationStatus;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={isDisabled}
                                className={`adm_filter_pill ${active ? "active" : ""}`}
                                onClick={(e) => {
                                  const value = opt.id;
                                  triggerFloatingScore(e, "temp", {
                                    communicationStatus,
                                    contactMode,
                                    counsel,
                                    counselType,
                                    leadTemperature: value,
                                  });
                                  setLeadTemperature(value);
                                  if (value == 6) {
                                    setFollowUpStatusId(null);
                                    setFollowUpStatusIdError("");
                                    setNxtFollowupDate(null);
                                    setNxtFollowupDateError("");
                                    setNextFollowupTime(null);
                                    setAddTodayFollowup(false);
                                  }
                                  if (validationTrigger) {
                                    setLeadTemperatureError(
                                      selectValidator(value),
                                    );
                                  }
                                }}
                                style={{
                                  "--pill-color": opt.color || "#4f46e5",
                                  ...(isDisabled
                                    ? { opacity: 0.55, cursor: "not-allowed" }
                                    : {}),
                                }}
                              >
                                {opt.icon ? (
                                  <span
                                    style={{
                                      display: "inline-flex",
                                      alignItems: "center",
                                      color: active
                                        ? "#ffffff"
                                        : opt.color || "#4f46e5",
                                    }}
                                  >
                                    {opt.icon}
                                  </span>
                                ) : (
                                  <span className="adm_filter_pill_dot" />
                                )}
                                <span>{opt.filterLabel || opt.name}</span>
                              </button>
                            );
                          })}
                        </div>
                        {leadTemperatureError && (
                          <div
                            style={{
                              fontSize: "10px",
                              color: "#d32f2f",
                              marginTop: "4px",
                            }}
                          >
                            Lead Temperature {leadTemperatureError}
                          </div>
                        )}
                      </div>

                      {/* 5. Expected Join Date + Presets */}
                      <div style={{ marginBottom: "11px" }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: "6px",
                            marginBottom: "10px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: "#1e293b",
                            }}
                          >
                            Expected Join Date
                          </span>
                          <div
                            style={{
                              display: "flex",
                              gap: "4px",
                              flexWrap: "wrap",
                            }}
                          >
                            {[
                              {
                                label: "Today",
                                getDate: () => moment().toDate(),
                              },
                              {
                                label: "Tomorrow",
                                getDate: () => moment().add(1, "day").toDate(),
                              },
                              {
                                label: "This Week",
                                getDate: () => moment().endOf("week").toDate(),
                              },
                              {
                                label: "Next Week",
                                getDate: () =>
                                  moment()
                                    .add(1, "week")
                                    .startOf("isoWeek")
                                    .toDate(),
                              },
                              {
                                label: "Next Month",
                                getDate: () =>
                                  moment()
                                    .add(1, "month")
                                    .startOf("month")
                                    .toDate(),
                              },
                            ].map((preset) => {
                              const isDisabled =
                                contactMode == 6 || !communicationStatus;
                              return (
                                <button
                                  key={preset.label}
                                  type="button"
                                  disabled={isDisabled}
                                  className="adm_filter_pill"
                                  onClick={() =>
                                    setExpectDateJoin(preset.getDate())
                                  }
                                  style={{
                                    padding: "2px 8px",
                                    fontSize: "10px",
                                    marginBottom: 0,
                                    ...(isDisabled
                                      ? { opacity: 0.55, cursor: "not-allowed" }
                                      : {}),
                                  }}
                                >
                                  {preset.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <CommonMuiDatePicker
                          label="Expected Join Date"
                          required={false}
                          onChange={(value) => {
                            setExpectDateJoin(value);
                          }}
                          value={expectDateJoin}
                          error=""
                          disablePreviousDates={true}
                          maxDays={30}
                          height={"32px"}
                          labelFontSize={"11px"}
                          labelMarginTop={"0px"}
                          iconSize={"15px"}
                          disabled={contactMode == 6 || !communicationStatus}
                          errorFontSize={"9px"}
                        />
                      </div>
                    </>
                  )}

                  {/* Follow-Up Planning */}
                  <div
                    style={{
                      borderTop: "1px solid #e2e8f0",
                      margin: "12px 0 10px 0px",
                      paddingTop: "10px",
                    }}
                  >
                    <div>
                      <SectionHeader title="5. Follow-Up Planning" />
                    </div>
                  </div>
                  <div style={{ marginBottom: "4px", marginTop: "-8px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: "6px",
                        marginBottom: "10px",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: "#1e293b",
                        }}
                      >
                        Next Follow-Up Date &amp; Time
                        {communicationStatus && contactMode != 6 ? (
                          <span style={{ color: "#ef4444" }}> *</span>
                        ) : null}
                      </span>
                      <div
                        style={{
                          display: "flex",
                          gap: "4px",
                          flexWrap: "wrap",
                        }}
                      >
                        {[
                          {
                            label: "Next 2 Hours",
                            getDate: () => moment().add(2, "hours").toDate(),
                          },
                          {
                            label: "Tomorrow",
                            getDate: () =>
                              moment()
                                .add(1, "day")
                                .hour(10)
                                .minute(0)
                                .second(0)
                                .toDate(),
                          },
                          {
                            label: "Next Week",
                            getDate: () =>
                              moment()
                                .add(1, "week")
                                .startOf("isoWeek")
                                .hour(10)
                                .minute(0)
                                .second(0)
                                .toDate(),
                          },
                        ].map((preset) => {
                          const isDisabled =
                            !communicationStatus ||
                            contactMode == 6 ||
                            (communicationStatus == 1 &&
                              (leadTemperature == "" ||
                                leadTemperature == null ||
                                leadTemperature == 6));
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              disabled={isDisabled}
                              className="adm_filter_pill"
                              onClick={() => {
                                const dt = preset.getDate();
                                setNxtFollowupDate(dt);
                                setNxtFollowupDateError("");
                                if (
                                  !(hasScreeningSaved && isReAssign == false)
                                ) {
                                  setNextFollowupTime(dt);
                                }
                              }}
                              style={{
                                padding: "2px 8px",
                                fontSize: "10px",
                                marginBottom: 0,
                                ...(isDisabled
                                  ? { opacity: 0.55, cursor: "not-allowed" }
                                  : {}),
                              }}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <Row gutter={[10, 10]} style={{ marginBottom: "8px" }}>
                      <Col xs={24} sm={12}>
                        <CommonMuiDatePicker
                          label="Next Follow-up Date"
                          required={
                            communicationStatus && contactMode != 6
                              ? true
                              : false
                          }
                          value={nxtFollowupDate}
                          onChange={(val) => {
                            setNxtFollowupDate(val);
                            setNxtFollowupDateError(selectValidator(val));
                          }}
                          disablePreviousDates={true}
                          maxDays={30}
                          error={nxtFollowupDateError}
                          height={"32px"}
                          fontSize={"12px"}
                          errorFontSize={"9px"}
                          labelFontSize={"11px"}
                          labelMarginTop={"0px"}
                          iconSize={"15px"}
                          disabled={
                            !communicationStatus ||
                            contactMode == 6 ||
                            (communicationStatus == 1 &&
                              (leadTemperature == "" ||
                                leadTemperature == null ||
                                leadTemperature == 6)) ||
                            (updateLeadItem?.completed_followup_count != null &&
                              updateLeadItem?.completed_followup_count != 0 &&
                              isReAssign == false)
                          }
                        />
                      </Col>
                      <Col xs={24} sm={12}>
                        <CommonMuiDateTimePicker
                          label="Next Follow-up Time"
                          required={false}
                          value={nextFollowupTime}
                          onChange={(val) => setNextFollowupTime(val)}
                          error={""}
                          onlyTime={true}
                          height={"32px"}
                          fontSize={"12px"}
                          labelFontSize={"11px"}
                          labelMarginTop={"0px"}
                          iconSize={"15px"}
                          disabled={
                            contactMode == 6 ||
                            (hasScreeningSaved && isReAssign == false) ||
                            leadTemperature == 6
                          }
                        />
                      </Col>
                    </Row>
                  </div>
                </div>
              </div>
            </div>
          </Col>
        </Row>

        <Row gutter={8}>
          <Col span={12}>
            <div
              style={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  ...cardStyle,
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <SectionHeader title="6. Remarks" />
                <div
                  style={{
                    marginBottom: "8px",
                    flex: 1,
                    display: "flex",
                    flexDirection: "column",
                    position: "relative",
                  }}
                  onFocusCapture={() => setRemarksFocused(true)}
                  onBlurCapture={() => setRemarksFocused(false)}
                >
                  <SuggestedRemarksBar
                    value={comments}
                    visible={remarksFocused}
                    onSelect={(text) => {
                      setComments(text);
                      setCommentsError(addressValidator(text));
                    }}
                    disabled={contactMode == 6}
                  />
                  <CommonTextArea
                    label={""}
                    textAreaStyle={{
                      height: "100%",
                      resize: "none",
                      flex: 1,
                    }}
                    style={{
                      flex: 1,
                      display: "flex",
                      flexDirection: "column",
                    }}
                    placeholder="Enter remarks..."
                    value={comments}
                    onChange={(e) => {
                      setComments(e.target.value);
                      setCommentsError(addressValidator(e.target.value));
                    }}
                    error={commentsError ? `Comments ${commentsError}` : ""}
                    disabled={contactMode == 6}
                  />
                </div>
              </div>
            </div>
          </Col>
          <Col span={12}>
            <div style={{ ...cardStyle, padding: "0" }}>
              <div className="leadscore_header">
                <div>
                  <div className="leadscore_header_title">
                    Score Criteria (Max 100)
                  </div>
                  <div className="leadscore_header_subtitle">
                    Updates live as you fill the form
                  </div>
                </div>
                <div className="leadscore_header_right">
                  <span
                    className="leadscore_band_badge"
                    style={{
                      background: leadScoreResult.band.bg,
                      color: leadScoreResult.band.color,
                    }}
                  >
                    {leadScoreResult.band.label}
                  </span>
                  <span className="leadscore_total_badge">
                    {leadScoreResult.totalScore}
                    <span className="leadscore_total_max">/100</span>
                  </span>
                </div>
              </div>
              <div className="leadscore_top_bar_track">
                <div
                  className="leadscore_top_bar_fill"
                  style={{
                    width: `${leadScoreResult.totalScore}%`,
                    background: leadScoreResult.band.barColor,
                  }}
                />
              </div>
              <div className="leadscore_body">
                {leadScoreResult.items.map((item, idx) => {
                  const active = item.earned > 0;
                  const isFull = item.max > 0 && item.earned >= item.max;
                  const isLast = idx === leadScoreResult.items.length - 1;
                  return (
                    <div
                      key={item.key}
                      className={`leadscore_criteria_row ${
                        isLast ? "leadscore_criteria_row--last" : ""
                      }`}
                    >
                      <div className="leadscore_criteria_left">
                        <span
                          className={`leadscore_criteria_check ${
                            isFull ? "leadscore_criteria_check--full" : ""
                          }`}
                        >
                          {isFull && <MdCheck size={11} color="#ffffff" />}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <span className="leadscore_criteria_title">
                            {item.label}
                          </span>
                          <span className="leadscore_criteria_detail">
                            ({item.detail})
                          </span>
                        </div>
                      </div>
                      <span
                        className={`leadscore_criteria_points ${
                          active ? "leadscore_criteria_points--active" : ""
                        }`}
                      >
                        +{item.earned}
                        <span className="leadscore_criteria_max">
                          {" "}
                          / {item.max}
                        </span>
                      </span>
                    </div>
                  );
                })}
                <div className="leadscore_footer_row">
                  <span className="leadscore_footer_label">
                    Total Score
                    {leadScoreResult.isDeadLead && (
                      <span className="leadscore_dead_note">
                        (Overridden to 0 — Dead / Data Incorrect)
                      </span>
                    )}
                  </span>
                  <span
                    className="leadscore_footer_total"
                    style={{ color: leadScoreResult.band.color }}
                  >
                    {leadScoreResult.totalScore} / 100
                  </span>
                </div>
              </div>
            </div>
          </Col>
        </Row>

        <div
          className="addnewlead_form_footer_container"
          style={{
            transform: showActionBar ? "translateY(0)" : "translateY(-4px)",
            opacity: showActionBar ? 1 : 0.8,
          }}
        >
          <Button
            className="animated-cancel-btn"
            onClick={() => formReset()}
            style={{
              borderRadius: "6px",
              fontWeight: 500,
              borderColor: "#cbd5e1",
              color: "#334155",
              fontSize: "13px",
            }}
          >
            Cancel
          </Button>
          {!updateLeadItem && !isReAssign && (
            <Button
              type="primary"
              onClick={() => handleSubmit("ShareModal")}
              loading={buttonLoading}
              style={{
                borderRadius: "6px",
                fontWeight: 500,
                backgroundColor: "#5b69ca",
                borderColor: "#5b69ca",
                color: "#ffffff",
                height: "33px",
                fontSize: "13px",
              }}
            >
              Share and Save
            </Button>
          )}
          <Button
            className="animated-save-btn"
            onClick={() => handleSubmit("Save Only")}
            loading={buttonLoading}
            style={{
              borderRadius: "6px",
              fontWeight: 500,
              border: "1px solid #2563eb",
              color: "#2563eb",
              height: "33px",
              fontSize: "13px",
            }}
          >
            {isReAssign
              ? "Re-Assign"
              : updateLeadItem
                ? "Update Lead"
                : "Save & Add Another"}
          </Button>
        </div>

        {/* Share and Save Assignment Modal */}
        <Modal
          title="Share and Assign Lead"
          open={isOpenShareModal}
          onCancel={() => {
            if (!buttonLoading) {
              setIsOpenShareModal(false);
            }
          }}
          footer={[
            <Button
              key="cancel"
              onClick={() => setIsOpenShareModal(false)}
              disabled={buttonLoading}
              className="leads_coursemodal_cancelbutton"
            >
              Cancel
            </Button>,
            <Button
              key="share"
              type="primary"
              loading={buttonLoading}
              onClick={() => handleSubmit("ShareConfirm")}
              style={{
                backgroundColor: "#5b69ca",
                borderColor: "#5b69ca",
              }}
            >
              Share and Save
            </Button>,
          ]}
          width={440}
          destroyOnClose={false}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "24px",
              marginTop: "16px",
              marginBottom: "8px",
            }}
          >
            <CommonSelectField
              label="Region"
              required={true}
              value={shareRegionId}
              options={regionOptions}
              error={shareRegionError}
              height="36px"
              labelFontSize="12px"
              labelMarginTop="0px"
              onChange={(e) => {
                const val = e.target.value;
                setShareRegionId(val);
                setShareBranchId(null);
                setShareAssignTo("OPEN");
                setShareRegionError(selectValidator(val));
                setShareBranchError("");
                setShareAssignToError("");
                setShareUserOptions([{ id: "OPEN", name: "Open" }]);
                setShareRegionManager({ id: null, view_id: null, name: "" });
                setShareBranchManager({ id: null, view_id: null, name: "" });
                loadShareBranches(val);
              }}
            />

            <CommonSelectField
              label="Branch"
              required={true}
              value={shareBranchId}
              options={shareBranchOptions}
              error={shareBranchError}
              height="36px"
              labelFontSize="12px"
              labelMarginTop="0px"
              disabled={!shareRegionId || shareRegionId == 3}
              onChange={(e) => {
                const val = e.target.value;
                setShareBranchId(val);
                setShareAssignTo("OPEN");
                setShareBranchError(selectValidator(val));
                setShareAssignToError("");
                loadShareUsers(shareRegionId, val);
                loadShareBranchManagers(val);
              }}
              errorFontSize={"9px"}
            />

            <CommonSelectField
              label={shareUsersLoading ? "Assign To (Loading...)" : "Assign To"}
              required={true}
              value={shareAssignTo}
              options={shareUserOptions}
              error={shareAssignToError}
              height="36px"
              labelFontSize="12px"
              labelMarginTop="0px"
              disabled={!shareBranchId || shareUsersLoading}
              onChange={(e) => {
                const val = e.target.value;
                setShareAssignTo(val);
                setShareAssignToError(selectValidator(val));
              }}
            />
          </div>
        </Modal>

        {/* partial match confirmation modal */}
        <Modal
          open={partialMatchConfirm.open}
          onCancel={handleClosePartialMatchModal}
          footer={null}
          width={480}
          centered
        >
          <div className="partial_match_modal_header">
            <div className="partial_match_modal_icon">
              <FiAlertTriangle size={20} />
            </div>
            <div>
              <h4 className="partial_match_modal_title">
                Similar{" "}
                {partialMatchConfirm.type === "area" ? "Areas" : "Courses"}{" "}
                Found
              </h4>
              <p className="partial_match_modal_subtitle">
                Matching results for{" "}
                <span className="partial_match_modal_query">
                  "{partialMatchConfirm.searchText}"
                </span>
              </p>
            </div>
          </div>

          <div className="partial_match_modal_tags_box">
            <div className="partial_match_modal_tags_label">
              Partially Matched{" "}
              {partialMatchConfirm.type === "area" ? "Areas" : "Courses"} (
              {partialMatchConfirm.matches.length})
            </div>
            <div className="partial_match_modal_tags_list">
              {partialMatchConfirm.matches.map((item) => (
                <span
                  key={item.id ?? item.name}
                  className="partial_match_modal_tag"
                >
                  {partialMatchConfirm.type === "area" ? (
                    <FiMapPin size={12} />
                  ) : (
                    <FiBookOpen size={12} />
                  )}
                  <span>{item.name}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="partial_match_modal_question">
            These {partialMatchConfirm.type === "area" ? "areas" : "courses"}{" "}
            are partially matched. Do you want to continue creating a new one?
          </div>

          <div className="partial_match_modal_footer">
            <Button
              onClick={handleClosePartialMatchModal}
              className="leads_coursemodal_cancelbutton partial_match_modal_btn"
            >
              No, Cancel
            </Button>
            <Button
              type="primary"
              onClick={handleConfirmPartialMatchCreate}
              className="partial_match_modal_btn partial_match_modal_confirm_btn"
            >
              Yes, Continue
            </Button>
          </div>
        </Modal>

        {/* add course modal */}
        <Modal
          title="Add Course"
          open={isOpenAddCourseModal}
          onCancel={() => {
            setIsOpenAddCourseModal(false);
            setCourseName("");
            setCourseNameError("");
          }}
          footer={[
            <Button
              key="cancel"
              onClick={() => {
                setIsOpenAddCourseModal(false);
                setCourseName("");
                setCourseNameError("");
              }}
              className="leads_coursemodal_cancelbutton"
            >
              Cancel
            </Button>,

            addCourseLoading ? (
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
                onClick={handleCreateCourse}
                className="leads_coursemodal_createbutton"
              >
                Create
              </Button>
            ),
          ]}
          width="35%"
        >
          <div style={{ marginTop: "20px", marginBottom: "20px" }}>
            <CommonInputField
              label="Course Name"
              required={true}
              onChange={(e) => {
                setCourseName(e.target.value);
                setCourseNameError(addressValidator(e.target.value));
              }}
              value={courseName}
              error={courseNameError}
            />
          </div>

          <div className="lead_course_instruction_container">
            <p style={{ fontSize: "12px", fontWeight: 500 }}>Note:</p>
            <p style={{ fontSize: "13px", marginTop: "2px" }}>
              Make sure the course name remains exactly as{" "}
              <span style={{ fontWeight: 600 }}>‘Google’</span>
            </p>
            <p style={{ fontSize: "12px", fontWeight: 500, marginTop: "6px" }}>
              Example:
            </p>
            <ul>
              <li>Full Stack Development</li>
              <li>Core Java</li>
            </ul>
          </div>
        </Modal>

        {/* add area modal */}
        <Modal
          title="Add Area"
          open={isOpenAddAreaModal}
          onCancel={() => {
            setIsOpenAddAreaModal(false);
            setAreaName("");
            setAreaNameError("");
          }}
          footer={[
            <Button
              key="cancel"
              onClick={() => {
                setIsOpenAddAreaModal(false);
                setAreaName("");
                setAreaNameError("");
              }}
              className="leads_coursemodal_cancelbutton"
            >
              Cancel
            </Button>,

            addCourseLoading ? (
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
                onClick={handleCreateArea}
                className="leads_coursemodal_createbutton"
              >
                Create
              </Button>
            ),
          ]}
          width="35%"
        >
          <div style={{ marginTop: "20px", marginBottom: "20px" }}>
            <CommonInputField
              label="Area Name"
              required={true}
              onChange={(e) => {
                setAreaName(e.target.value);
                setAreaNameError(addressValidator(e.target.value));
              }}
              value={areaName}
              error={areaNameError}
            />
          </div>

          <div className="lead_course_instruction_container">
            <p style={{ fontSize: "12px", fontWeight: 500 }}>Note:</p>
            <p style={{ fontSize: "13px", marginTop: "2px" }}>
              Make sure the area name remains exactly as{" "}
              <span style={{ fontWeight: 600 }}>‘Google’</span>
            </p>
            <p style={{ fontSize: "12px", fontWeight: 500, marginTop: "6px" }}>
              Example:
            </p>
            <ul>
              <li>Velachery</li>
              <li>Perungudi</li>
            </ul>
          </div>
        </Modal>
        <FloatingScoreOverlay items={floatingScores} />
      </div>
    );
  },
);
export default AddNewLead;
