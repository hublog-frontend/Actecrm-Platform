import React, { useState, useEffect, useRef } from "react";
import { InputAdornment } from "@mui/material";
import {
  Row,
  Col,
  Drawer,
  Flex,
  Tooltip,
  Button,
  Radio,
  Modal,
  Upload,
  Avatar,
  Divider,
  Tag,
} from "antd";
import { PlusOutlined, RedoOutlined } from "@ant-design/icons";
import CommonOutlinedInput from "../Common/CommonOutlinedInput";
import { CiSearch } from "react-icons/ci";
import CommonTable from "../Common/CommonTable";
import { AiOutlineEdit } from "react-icons/ai";
import { RiDeleteBinLine } from "react-icons/ri";
import { LuIndianRupee } from "react-icons/lu";
import "./styles.css";
import CommonInputField from "../Common/CommonInputField";
import { FiEyeOff, FiEye, FiPlus } from "react-icons/fi";
import {
  addressValidator,
  confirmPasswordValidator,
  formatToBackendIST,
  getActiveTargetMonthRange,
  mobileValidator,
  nameValidator,
  passwordValidator,
  selectValidator,
} from "../Common/Validation";
import {
  createUser,
  getBranches,
  getUserDownline,
  getUserPermissions,
  getUsers,
  setUserTarget,
  updateUser,
} from "../ApiService/action";
import { CommonMessage } from "../Common/CommonMessage";
import CommonSpinner from "../Common/CommonSpinner";
import { useDispatch, useSelector } from "react-redux";
import {
  storeAllUsersList,
  storeChildUsers,
  storeDownlineUsers,
  storeUserPermissions,
  storeUserSearchValue,
  storeUsersList,
} from "../Redux/Slice";
import { IoFilter } from "react-icons/io5";
import { IoIosClose } from "react-icons/io";
import {
  LuCloudUpload,
  LuUser,
  LuBriefcase,
  LuShieldCheck,
  LuUserPlus,
} from "react-icons/lu";
import { FaUserLarge } from "react-icons/fa6";
import CommonAntdMultiSelect from "../Common/CommonAntMultiSelect";
import moment from "moment";
import TargetMonthPicker from "./TargetMonthPicker";
import CommonDeviceDetails from "../Common/CommonDeviceDetails";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import PrismaZoom from "react-prismazoom";
import CommonSelectField from "../Common/CommonSelectField";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import { PiClockCounterClockwiseBold } from "react-icons/pi";
import UserTrackDrawer from "./UserTrackDrawer";

const { Dragger } = Upload;

export default function Users({
  setUsersCount,
  userTableLoading,
  setUserTableLoading,
  pagination,
  setPagination,
}) {
  //search userefs start
  const searchTimeoutRef = useRef(null);
  const prevSelectedUserIdRef = useRef("[]");
  const abortControllerRef = useRef(null);
  //search userefs end
  // const device = CommonDeviceDetails();
  const dispatch = useDispatch();
  const usersData = useSelector((state) => state.userslist);
  const userSearchValue = useSelector((state) => state.usersearchvalue);
  const allUsersData = useSelector((state) => state.alluserslist);
  const rolesData = useSelector((state) => state.rolelist);
  //permissions
  const permissions = useSelector((state) => state.userpermissions);
  //regions
  const regionOptions = useSelector((state) => state.globalregionslist);

  const [isOpenAddDrawer, setIsOpenAddDrawer] = useState(false);
  const [assignUsersData, setAssignUsersData] = useState(allUsersData);
  const [userId, setUserId] = useState("");
  const [viewUserId, setViewUserId] = useState("");
  const [viewUserIdError, setViewUserIdError] = useState("");
  const [profileName, setProfileName] = useState("");
  const [profileNameError, setProfileNameError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [confirmPasswordError, setConfirmPasswordError] = useState("");

  const getRegionPrefix = (rId) => {
    if (rId == 1) return "CHN";
    if (rId == 2) return "BNG";
    if (rId == 3) return "HUB";
    return "HUB";
  };
  const [profileImage, setProfileImage] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState("");
  const [mobile, setMobile] = useState("");
  const [mobileError, setMobileError] = useState("");
  const [regionId, setRegionId] = useState(3);
  const [regionError, setRegionError] = useState("");
  const [branchOptions, setBranchOptions] = useState([]);
  const [branchId, setBranchId] = useState("");
  const [branchIdError, setBranchIdError] = useState("");
  const [childUsers, setChildUsers] = useState([]);
  const [userRoles, setUserRoles] = useState([]);
  const [userRolesError, setUserRolesError] = useState("");
  const [isSaleIncluded, setIsSaleIncluded] = useState(false);
  const [targetMonth, setTargetMonth] = useState(null);
  const [targetMonthStartDate, setTargetMonthStartDate] = useState(null);
  const [targetMonthEndDate, setTargetMonthEndDate] = useState(null);
  const [target, setTarget] = useState("");
  const [validationTrigger, setValidationTrigger] = useState(false);
  const [buttonLoading, setButtonLoading] = useState(false);
  // const [usersData, setUsersData] = useState([]);
  const [editUserId, setEditUserId] = useState(null);
  //filter usestates
  const [searchValue, setSearchValue] = useState("");
  const [isOpenRoleModal, setIsOpenRoleModal] = useState(false);
  const [selectedRoleIds, setSelectedRoleIds] = useState([]);
  const [isOpenProfileModal, setIsOpenProfileModal] = useState("");
  const [selectedRegionId, setSelectedRegionId] = useState(null);
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);
  //set target usestates
  const [selectedRows, setSelectedRows] = useState([]);
  const [selectedRowKeys, setSelectedRowKeys] = useState([]);
  const [isShowAddTarget, setIsShowAddTarget] = useState(false);
  const [isOpenAssignTargetModal, setIsOpenAssignTargetModal] = useState(false);
  const [assignTargetMonth, setAssignTargetMonth] = useState(null);
  const [assignTargetMonthError, setAssignTargetMonthError] = useState(null);
  const [assignTargetMonthStartDate, setAssignTargetMonthStartDate] =
    useState(null);
  const [assignTargetMonthEndDate, setAssignTargetMonthEndDate] =
    useState(null);
  const [assignTargetValue, setAssignTargetValue] = useState("");
  const [assignTargetValueError, setAssignTargetValueError] = useState("");
  const [targetLoader, setTargetLoader] = useState(false);
  const [activeStatus, setActiveStatus] = useState("Active");
  const [isOpenTrackDrawer, setIsOpenTrackDrawer] = useState(false);
  const [trackUser, setTrackUser] = useState(null);

  const columns = [
    {
      title: "User",
      key: "user",
      width: 190,
      render: (text, record) => {
        return (
          <Flex align="center" gap={12}>
            <Avatar
              src={record.profile_image}
              icon={!record.profile_image && <FaUserLarge size={14} />}
              size={40}
              className={record.profile_image ? "user_table_avatar" : ""}
              style={{
                backgroundColor: record.profile_image
                  ? "transparent"
                  : "#f0f0f0",
                color: "#bfbfbf",
                border: "1px solid #f0f0f0",
                flexShrink: 0,
              }}
              onClick={() => {
                if (record.profile_image) {
                  setIsOpenProfileModal(true);
                  setProfileImage(record.profile_image);
                }
              }}
            />
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "2px",
                minWidth: 0,
                flex: 1,
              }}
            >
              <div
                style={{
                  fontWeight: 600,
                  fontSize: "14px",
                  color: "#262626",
                  lineHeight: "1.2",
                }}
              >
                <EllipsisTooltip text={record.user_name} />
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "#8c8c8c",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  width: "100%",
                }}
                title={record.view_user_id}
              >
                {record.view_user_id}
              </div>
            </div>
          </Flex>
        );
      },
    },
    { title: "Mobile", key: "phone", dataIndex: "phone" },
    { title: "Password", key: "password", dataIndex: "password" },
    {
      title: "Assigned Users",
      key: "child_users",
      dataIndex: "child_users",
      width: 180,
      render: (text, record) => {
        const childUsers = record.child_users || [];

        // Short inline text for display
        const shortText = childUsers.map((u) => u.user_name).join(", ");

        // Numbered multiline text for tooltip
        const longText = childUsers
          .map((user, index) => `${index + 1}. ${user.user_name}`)
          .join("\n");

        // Only show tooltip if text is long
        const isLong = shortText.length > 25;

        return (
          <>
            {isLong ? (
              <Tooltip
                color="#fff"
                placement="bottom"
                title={
                  <div
                    style={{
                      maxHeight: "140px",
                      overflowY: "auto",
                      whiteSpace: "pre-line",
                      lineHeight: "26px",
                    }}
                  >
                    {longText}
                  </div>
                }
                className="leadtable_comments_tooltip"
                styles={{
                  body: {
                    backgroundColor: "#fff",
                    color: "#333",
                    fontWeight: 500,
                    fontSize: "13px",
                  },
                }}
              >
                <p
                  style={{
                    cursor: "pointer",
                    marginBottom: 0,
                    whiteSpace: "nowrap",
                  }}
                >
                  {shortText.slice(0, 20) + "..."}
                </p>
              </Tooltip>
            ) : (
              <p style={{ marginBottom: 0 }}>{shortText}</p>
            )}
          </>
        );
      },
    },
    {
      title: "Roles",
      key: "roles",
      dataIndex: "roles",
      width: 160,
      render: (text, record) => {
        const roles = record.roles || [];

        // Short inline text for display
        const shortText = roles.map((r) => r.role_name).join(", ");

        // Numbered multiline text for tooltip
        const longText = roles
          .map((user, index) => `${index + 1}. ${user.role_name}`)
          .join("\n");

        // Only show tooltip if text is long
        const isLong = shortText.length > 25;

        return (
          <>
            {isLong ? (
              <Tooltip
                color="#fff"
                placement="bottom"
                title={
                  <div
                    style={{
                      maxHeight: "140px",
                      overflowY: "auto",
                      whiteSpace: "pre-line",
                      lineHeight: "26px",
                    }}
                  >
                    {longText}
                  </div>
                }
                className="leadtable_comments_tooltip"
                styles={{
                  body: {
                    backgroundColor: "#fff",
                    color: "#333",
                    fontWeight: 500,
                    fontSize: "13px",
                  },
                }}
              >
                <p
                  style={{
                    cursor: "pointer",
                    marginBottom: 0,
                    whiteSpace: "nowrap",
                  }}
                >
                  {shortText.slice(0, 20) + "..."}
                </p>
              </Tooltip>
            ) : (
              <p style={{ marginBottom: 0 }}>{shortText}</p>
            )}
          </>
        );
      },
    },
    {
      title: "Region",
      key: "region_name",
      dataIndex: "region_name",
      width: 110,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Branch",
      key: "branch_name",
      dataIndex: "branch_name",
      width: 130,
      render: (text) => {
        return <EllipsisTooltip text={text} />;
      },
    },
    {
      title: "Last Login At",
      key: "last_login_date",
      dataIndex: "last_login_date",
      width: 140,
      render: (text, record) => {
        return (
          <div>
            <EllipsisTooltip
              text={text ? moment(text).format("DD/MM/YYYY - HH:mm:ss") : "-"}
            />
          </div>
        );
      },
    },
    {
      title: "Status",
      key: "is_active",
      dataIndex: "is_active",
      width: 110,
      align: "center",
      fixed: "right",
      render: (text) => {
        const isActive = text === 1;

        return (
          <Tag
            className={`role-status-tag ${
              isActive ? "role-status-active" : "role-status-inactive"
            }`}
          >
            <span className="role-status-dot" />
            {isActive ? "Active" : "In-Active"}
          </Tag>
        );
      },
    },
    {
      title: "Action",
      key: "action",
      dataIndex: "action",
      width: 100,
      fixed: "right",
      render: (text, record) => {
        return (
          <div className="trainers_actionbuttonContainer">
            {permissions.includes("Update User") && (
              <Tooltip title="Edit User">
                <AiOutlineEdit
                  size={18}
                  className="trainers_action_icons"
                  onClick={() => handleEdit(record)}
                />
              </Tooltip>
            )}
            <Tooltip title="User Track History">
              <PiClockCounterClockwiseBold
                size={18}
                className="trainers_action_icons"
                onClick={() => {
                  setTrackUser(record);
                  setIsOpenTrackDrawer(true);
                }}
              />
            </Tooltip>
          </div>
        );
      },
    },
  ];

  useEffect(() => {
    const { month, startDate, endDate } = getActiveTargetMonthRange();
    //month
    setTargetMonth(month);
    setAssignTargetMonth(month);
    //start
    setAssignTargetMonthStartDate(startDate);
    setTargetMonthStartDate(startDate);
    //end
    setTargetMonthEndDate(endDate);
    setAssignTargetMonthEndDate(endDate);
    getBranchesData(3);
  }, []);

  //https://jsonplaceholder.typicode.com/users

  const getTestingData = async () => {
    const params = new URLSearchParams({
      search_value: "",
    });

    // const payload = {
    //   name:"Balaji",
    // }

    const payload = new FormData();

    payload.append("name", "Balaji");

    try {
      const response = await fetch(
        `https://jsonplaceholder.typicode.com/users`,
        {
          method: "POST",
          // headers:{'Content-Type':"application/json"},
          body: payload,
        },
      );
      const data = await response.json();
      console.log("dataaa", data);
    } catch (error) {
      console.log("error", error);
    }
  };

  useEffect(() => {
    if (userSearchValue) {
      setSearchValue(userSearchValue);
    } else {
      setSearchValue("");
    }
  }, [userSearchValue]);

  useEffect(() => {
    setAssignUsersData(allUsersData);
  }, [allUsersData]);

  const fetchUsersData = (overrides = {}) => {
    getUsersData(
      overrides.searchvalue !== undefined ? overrides.searchvalue : searchValue,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      overrides.roles !== undefined ? overrides.roles : selectedRoleIds,
      overrides.pageNumber !== undefined
        ? overrides.pageNumber
        : pagination.page,
      overrides.limit !== undefined ? overrides.limit : pagination.limit,
    );
  };

  const getUsersData = async (
    searchvalue,
    regionId,
    branchId,
    roles,
    pageNumber,
    limit,
  ) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    setUserTableLoading(true);
    const payload = {
      ...(searchvalue && { keyword: searchvalue }),
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      ...(roles &&
        roles.length > 0 && { roles: roles.map((r) => parseInt(r)) }),
      page: pageNumber,
      limit: limit,
      include_profile_image: true,
    };
    try {
      const response = await getUsers(payload, {
        signal: abortController.signal,
      });
      console.log("users response", response);
      dispatch(storeUsersList(response?.data?.data?.data || []));
      const pagination = response?.data?.data?.pagination;
      setUsersCount(pagination.total);
      setPagination({
        page: pagination.page,
        limit: pagination.limit,
        total: pagination.total,
        totalPages: pagination.totalPages,
      });
      setTimeout(() => {
        if (abortControllerRef.current === abortController) {
          setUserTableLoading(false);
        }
      }, 300);
    } catch (error) {
      if (error?.name === "CanceledError" || error?.message === "canceled") {
        console.log("API call aborted due to new request");
        return;
      }
      dispatch(storeUsersList([]));
      console.log(error);
      setTimeout(() => {
        if (abortControllerRef.current === abortController) {
          setUserTableLoading(false);
        }
      }, 300);
    }
  };

  const handlePaginationChange = ({ page, limit }) => {
    fetchUsersData({ pageNumber: page, limit: limit });
  };

  const getAllUsersData = async () => {
    const payload = {
      page: 1,
      limit: 1000,
      include_profile_image: true,
    };
    try {
      const response = await getUsers(payload);
      dispatch(storeAllUsersList(response?.data?.data?.data || []));
      window.dispatchEvent(new CustomEvent("refreshRegionsAndBranchesTab"));
    } catch (error) {
      dispatch(storeAllUsersList([]));
      console.log(error);
    }
  };

  const searchGetBranchesData = async (regionid) => {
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
          setFilterBranchOptions(reordered);
        } else {
          setFilterBranchOptions(branch_data);
          setSelectedBranchId(branch_data[0]?.id);
        }
      } else {
        console.log("ooooooooooooooooooo");
        setFilterBranchOptions([]);
      }
    } catch (error) {
      setFilterBranchOptions([]);
      console.log("response status error", error);
    }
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
        }
      } else {
        console.log("ooooooooooooooooooo");
        setBranchOptions([]);
      }
    } catch (error) {
      setBranchOptions([]);
      console.log("response status error", error);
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
      const dataUrl = reader.result;
      setPreviewImage(dataUrl);
      setPreviewOpen(true);
    };
  };
  const handleProfileImageUpload = (file) => {
    const isJpgOrPng = file.type === "image/jpeg" || file.type === "image/png";
    if (!isJpgOrPng) {
      CommonMessage("error", "You can only upload JPG/PNG file!");
      return false;
    }
    const isLt5M = file.size / 1024 / 1024 < 5;
    if (!isLt5M) {
      CommonMessage("error", "Image must smaller than 5MB!");
      return false;
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      setProfileImage(reader.result);
    };
    return false;
  };

  const handleEdit = (item) => {
    console.log("clicked user", item);
    setEditUserId(item.id);

    // const prefix = getRegionPrefix(item?.region_id);
    // let numericId = item.user_id || "";
    // if (numericId.toUpperCase().startsWith(prefix)) {
    //   numericId = numericId.substring(prefix.length);
    // }
    setUserId(item?.user_id || "");
    setViewUserId(item.view_user_id || "");
    setProfileName(item.user_name);
    setPassword(item.password);
    setConfirmPassword(item.password);
    setProfileImage(item.profile_image || "");
    setMobile(item.phone || "");
    setRegionId(item?.region_id);
    getBranchesData(item?.region_id);
    setBranchId(item?.branch_id);
    const alterUserData = allUsersData.filter((f) => f.id != item.id);
    setAssignUsersData(alterUserData);

    if (item.child_users.length >= 1) {
      const alterChildUsers = item.child_users.map((c) => {
        return c.user_id;
      });
      setChildUsers(alterChildUsers);
    } else {
      setChildUsers([]);
    }

    if (item.roles.length >= 1) {
      const alterRoles = item.roles.map((r) => {
        return r.role_id;
      });
      setUserRoles(alterRoles);

      const is_sale_included = rolesData.some(
        (role) =>
          role.role_name === "Sale" && alterRoles.includes(role.role_id),
      );
      setIsSaleIncluded(is_sale_included);
    } else {
      setIsSaleIncluded(false);
      setUserRoles([]);
    }
    if (item.target_month) {
      const month = item.target_month.split("-")[1];
      console.log("monthhhh", month);
      setTargetMonth(month);
      const [monthName, year] = month.split(" - ");
      const selectedMonth = moment(`${monthName} ${year}`, "MMMM YYYY");

      // Start date: 26th of previous month
      const startDate = selectedMonth
        .clone()
        .subtract(1, "month")
        .date(26)
        .format("YYYY-MM-DD");

      // End date: 25th of selected month
      const endDate = selectedMonth.clone().date(25).format("YYYY-MM-DD");

      setTargetMonthStartDate(startDate);
      setTargetMonthEndDate(endDate);
    }
    setTarget(item.target_value);
    setActiveStatus(item.is_active == 1 ? "Active" : "In-Active");
    setIsOpenAddDrawer(true);
  };

  const handleSearch = (e) => {
    const input = e.target.value;
    setSearchValue(input);
    dispatch(storeUserSearchValue(input));

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    if (!input) {
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchUsersData({
        searchvalue: "",
        pageNumber: 1,
        limit: pagination.limit,
      });
      return;
    }

    searchTimeoutRef.current = setTimeout(() => {
      setPagination((prev) => ({ ...prev, page: 1 }));
      fetchUsersData({
        searchvalue: input,
        pageNumber: 1,
        limit: pagination.limit,
      });
    }, 400);
  };

  const handleSelectRole = async (e) => {
    const value = e.target.value;
    setSelectedRoleIds(value);
  };

  const handleSelectRoleBlur = async () => {
    const value = selectedRoleIds;

    // if (!value || value.length <= 0) return;

    const stringifiedValue = JSON.stringify(value || []);
    if (prevSelectedUserIdRef.current === stringifiedValue) {
      return;
    }
    prevSelectedUserIdRef.current = stringifiedValue;
    setPagination({
      page: 1,
    });
    fetchUsersData({ roles: value, pageNumber: 1 });
  };

  const handleSubmit = async () => {
    setValidationTrigger(true);
    const viewUserIdValidate = addressValidator(viewUserId);
    const profileNameValidate = selectValidator(profileName);
    const mobileValidate = mobileValidator(mobile, "in");
    const regionIdValidate = selectValidator(regionId);
    const branchIdValidate = selectValidator(branchId);
    const passwordValidate = passwordValidator(password);
    const confirmPasswordValidate = confirmPasswordValidator(
      password,
      confirmPassword,
    );
    const userRolesValidate = selectValidator(userRoles);

    setViewUserIdError(viewUserIdValidate);
    setProfileNameError(profileNameValidate);
    setMobileError(mobileValidate);
    setRegionError(regionIdValidate);
    setBranchIdError(branchIdValidate);
    setPasswordError(passwordValidate);
    setConfirmPasswordError(confirmPasswordValidate);
    setUserRolesError(userRolesValidate);

    if (
      viewUserIdValidate ||
      profileNameValidate ||
      mobileValidate ||
      regionIdValidate ||
      branchIdValidate ||
      passwordValidate ||
      confirmPasswordValidate ||
      userRolesValidate
    )
      return;
    setButtonLoading(true);

    const uniqueUsers = new Map();

    allUsersData.forEach((user) => {
      // check top level user
      if (childUsers.includes(user.user_id)) {
        uniqueUsers.set(user.user_id, {
          user_id: user.user_id,
          user_name: user.user_name,
        });
      }

      // check child users
      user.child_users.forEach((child) => {
        if (
          childUsers.includes(child.user_id) &&
          !uniqueUsers.has(child.user_id)
        ) {
          uniqueUsers.set(child.user_id, {
            user_id: child.user_id,
            user_name: child.user_name,
          });
        }
      });
    });

    const matchedUsers = Array.from(uniqueUsers.values());
    console.log("matchedUsers", matchedUsers);

    const uniqueRoles = new Map();

    rolesData.forEach((role) => {
      // Check top level role
      if (userRoles.includes(role.role_id)) {
        uniqueRoles.set(role.role_id, {
          role_id: role.role_id,
          role_name: role.role_name,
        });
      }

      // Check child users if exists
      if (Array.isArray(role.child_users)) {
        role.child_users.forEach((child) => {
          if (
            childUsers.includes(child.role_id) &&
            !uniqueRoles.has(child.role_id)
          ) {
            uniqueRoles.set(child.role_id, {
              role_id: child.role_id,
              role_name: child.role_name,
            });
          }
        });
      }
    });

    const matchedRoles = Array.from(uniqueRoles.values());
    console.log("matchedRoles", matchedRoles);

    const today = new Date();
    const payload = {
      ...(editUserId && { id: editUserId }),
      ...(editUserId ? { user_id: userId } : { user_id: viewUserId }),
      view_user_id: viewUserId,
      user_name: profileName,
      branch_id: branchId,
      password: password,
      phone: mobile,
      profile_image: profileImage,
      users: matchedUsers,
      roles: matchedRoles,
      target_start: targetMonthStartDate,
      target_end: targetMonthEndDate,
      target_value: target ? target : 0,
      is_active: activeStatus === "Active" ? 1 : 0,
    };

    if (editUserId) {
      try {
        const response = await updateUser(payload);
        console.log(response);
        CommonMessage("success", "User Updated");
        setTimeout(() => {
          fetchUsersData({});
          getAllUsersData();
          getUserDownlineData();
          formReset();
        }, 300);
      } catch (error) {
        setButtonLoading(false);
        CommonMessage(
          "error",
          error?.response?.data?.details ||
            "Something went wrong. Try again later",
        );
      }
    } else {
      try {
        const response = await createUser(payload);
        console.log(response);
        CommonMessage("success", "User Created");
        setTimeout(() => {
          fetchUsersData({});
          getAllUsersData();
          getUserDownlineData();
          formReset();
        }, 300);
      } catch (error) {
        setButtonLoading(false);
        CommonMessage(
          "error",
          error?.response?.data?.details ||
            "Something went wrong. Try again later",
        );
      }
    }
  };

  const formReset = () => {
    setIsOpenAddDrawer(false);
    setViewUserId("");
    setViewUserIdError("");
    setProfileName("");
    setProfileNameError("");
    setPassword("");
    setPasswordError("");
    setConfirmPassword("");
    setConfirmPasswordError("");
    setShowPassword(false);
    setShowConfirmPassword(false);
    setValidationTrigger(false);
    setButtonLoading(false);
    setEditUserId(null);
    setAssignUsersData(allUsersData);
    setChildUsers([]);
    setUserRoles([]);
    setUserRolesError("");
    setTargetMonth(null);
    setTargetMonthStartDate(null);
    setTargetMonthEndDate(null);
    setTarget("");
    setProfileImage("");
    setMobile("");
    setMobileError("");
    setRegionId(3);
    getBranchesData(3);
    setRegionError("");
    setBranchId(10);
    setBranchIdError("");
  };

  const getUserDownlineData = async () => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);
    let child_users;
    let downline_users;
    let user_roles;
    try {
      const response = await getUserDownline(convertAsJson?.user_id);
      console.log("user downline response", response);
      child_users = response?.data?.data?.child_users || [];
      downline_users = response?.data?.data?.downline_users || [];
      user_roles = response?.data?.data?.roles || [];
      dispatch(storeChildUsers(child_users));
      dispatch(storeDownlineUsers(downline_users));
    } catch (error) {
      user_roles = [];
      child_users = [];
      dispatch(storeChildUsers([]));
      dispatch(storeDownlineUsers([]));
      console.log("user downline error", error);
    } finally {
      setTimeout(() => {
        getPermissionsData(user_roles);
      }, 300);
    }
  };

  const getPermissionsData = async (user_roles) => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    const payload = {
      role_ids: user_roles,
    };
    try {
      const response = await getUserPermissions(payload);
      console.log("user permissions response", response);
      const permission = response?.data?.data;
      if (permission.length >= 1) {
        const updateData = permission.map((item) => {
          return item.permission_name;
        });
        console.log("permissions", updateData);
        dispatch(storeUserPermissions(updateData));
        setTimeout(() => {
          formReset();
        }, 300);
      }
    } catch (error) {
      console.log("user permissions error", error);
    }
  };

  const handleSelectedRow = (row) => {
    console.log("selected rowwww", row);
    setSelectedRows(row);
    const keys = row.map((item) => item.id); // or your unique row key
    setSelectedRowKeys(keys);
    if (row.length >= 1) {
      setIsShowAddTarget(true);
    } else {
      setIsShowAddTarget(false);
    }
  };

  const handleSetTarget = async () => {
    const targetMonthValidate = selectValidator(assignTargetMonth);
    const targetValueValidate = selectValidator(assignTargetValue);

    setAssignTargetMonthError(targetMonthValidate);
    setAssignTargetValueError(targetValueValidate);

    if (targetMonthValidate || targetValueValidate) return;

    setTargetLoader(true);
    const user_ids = selectedRows.map((item) => {
      return { user_id: item.user_id };
    });
    const payload = {
      user_ids: user_ids,
      target_start: assignTargetMonthStartDate,
      target_end: assignTargetMonthEndDate,
      target_value: assignTargetValue,
    };

    try {
      await setUserTarget(payload);
      setSelectedRows([]);
      setSelectedRowKeys([]);
      setTimeout(() => {
        setTargetLoader(false);
        setIsShowAddTarget(false);
        fetchUsersData({});
        getAllUsersData();
        assignTargetReset();
      }, 300);
    } catch (error) {
      setTargetLoader(false);
      CommonMessage(
        "error",
        error?.response?.data?.details ||
          "Something went wrong. Try again later",
      );
    }
  };

  const assignTargetReset = () => {
    setIsOpenAssignTargetModal(false);
    setAssignTargetMonthError("");
    setAssignTargetValue("");
    setAssignTargetValueError("");

    const { month, startDate, endDate } = getActiveTargetMonthRange();
    setAssignTargetMonth(month);
    setAssignTargetMonthStartDate(startDate);
    setAssignTargetMonthEndDate(endDate);
  };

  const handleRefresh = () => {
    setSearchValue("");
    dispatch(storeUserSearchValue(null));
    setSelectedRegionId(null);
    setSelectedBranchId(null);
    setFilterBranchOptions([]);
    setSelectedRoleIds([]);
    prevSelectedUserIdRef.current = "[]";
    getUsersData("", null, null, [], 1, pagination.limit);
  };

  return (
    <div>
      {/* <div>
        <h2>Device Information</h2>
        <pre>{JSON.stringify(device, null, 2)}</pre>
      </div> */}
      <Row>
        <Col xs={24} sm={24} md={24} lg={20}>
          <Row gutter={12}>
            <Col span={5}>
              <CommonOutlinedInput
                label="Search"
                width="100%"
                height="33px"
                labelFontSize="11px"
                icon={
                  searchValue ? (
                    <div
                      className="users_filter_closeIconContainer"
                      onClick={() => {
                        setSearchValue("");
                        dispatch(storeUserSearchValue(null));
                        setPagination({
                          page: 1,
                        });
                        fetchUsersData({ searchvalue: null, pageNumber: 1 });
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
                  padding: searchValue ? "0px 26px 0px 0px" : "0px 8px 0px 0px",
                }}
                onChange={handleSearch}
                value={searchValue}
              />
            </Col>
            <Col span={5}>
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
                  setPagination({
                    page: 1,
                    limit: pagination.limit,
                  });
                  fetchUsersData({
                    regionId: value,
                    branchId: null,
                    page: 1,
                  });
                  if (value) {
                    searchGetBranchesData(value);
                  } else {
                    setFilterBranchOptions([]);
                  }
                }}
                value={selectedRegionId}
                disableClearable={false}
              />
            </Col>

            <Col span={5}>
              <CommonSelectField
                height="33px"
                label="Select Branch"
                labelMarginTop="0px"
                labelFontSize="11px"
                options={filterBranchOptions}
                onChange={(e) => {
                  const value = e.target.value;
                  setSelectedBranchId(value);
                  setPagination({
                    page: 1,
                    limit: pagination.limit,
                  });
                  fetchUsersData({
                    branchId: value,
                    page: 1,
                  });
                }}
                value={selectedBranchId}
                disableClearable={false}
                disabled={selectedRegionId == 3 ? true : false}
              />
            </Col>

            <Col span={5}>
              <CommonMultiSelectField
                height="34px"
                label="Select Role"
                labelMarginTop="1px"
                labelFontSize="11px"
                width={"100%"}
                options={rolesData}
                onChange={handleSelectRole}
                onBlur={handleSelectRoleBlur}
                value={selectedRoleIds}
              />
            </Col>
          </Row>
        </Col>
        <Col
          xs={24}
          sm={24}
          md={24}
          lg={4}
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "12px",
          }}
        >
          {permissions.includes("Add User") && isShowAddTarget === false && (
            <button
              type="button"
              className="tickets_add_btn"
              onClick={() => {
                setIsOpenAddDrawer(true);
                setRegionId(3);
                setBranchId(10);
              }}
            >
              <FiPlus size={14} />
              <span>Add User</span>
            </button>
          )}

          {permissions.includes("Add User") && isShowAddTarget === true && (
            <button
              className="leadmanager_addleadbutton"
              onClick={() => {
                setIsOpenAssignTargetModal(true);
              }}
            >
              Assign Target
            </button>
          )}

          <Tooltip placement="top" title="Refresh">
            <Button
              className="leadmanager_refresh_button"
              onClick={handleRefresh}
            >
              <RedoOutlined
                className="refresh_icon"
                spin={userTableLoading}
              />
            </Button>
          </Tooltip>
        </Col>
      </Row>
      <div style={{ marginTop: "20px" }}>
        <CommonTable
          scroll={{ x: 1400 }}
          columns={columns}
          dataSource={usersData}
          dataPerPage={10}
          loading={userTableLoading}
          checkBox="true"
          size="small"
          className="questionupload_table"
          selectedDatas={handleSelectedRow}
          selectedRowKeys={selectedRowKeys}
          onPaginationChange={handlePaginationChange} // callback to fetch new data
          limit={pagination.limit} // page size
          page_number={pagination.page} // current page
          totalPageNumber={pagination.total} // total rows
        />
      </div>

      <Drawer
        title={
          <div className="users_adduser_drawer_header">
            <div className="users_adduser_drawer_header_icon">
              <LuUserPlus size={16} />
            </div>
            <div>
              <div className="users_adduser_drawer_title">
                {editUserId ? "Update User" : "Add New User"}
              </div>
              <div className="users_adduser_drawer_subtitle">
                {editUserId
                  ? "Modify account profile, branch, roles, and access"
                  : "Fill in details to onboard a CRM user"}
              </div>
            </div>
          </div>
        }
        open={isOpenAddDrawer}
        onClose={formReset}
        width="48%"
        className="users_adduser_drawer"
        style={{ position: "relative", paddingBottom: 65 }}
      >
        <input
          autoFocus
          style={{
            width: 0,
            height: 0,
            opacity: 0,
            position: "absolute",
            zIndex: -1,
          }}
        />

        {/* Profile Photo Hero Card */}
        <div className="users_adduser_hero_card">
          <div className="users_profile_upload_container">
            <Upload
              listType="picture-circle"
              fileList={
                profileImage
                  ? [
                      {
                        uid: "-1",
                        name: "image.png",
                        status: "done",
                        url: profileImage,
                      },
                    ]
                  : []
              }
              onRemove={() => setProfileImage("")}
              beforeUpload={handleProfileImageUpload}
              accept=".png,.jpg,.jpeg"
              onPreview={handlePreview}
              showUploadList={{ showPreviewIcon: true }}
            >
              {profileImage ? null : (
                <div className="users_profile_empty_state">
                  <div className="users_profile_empty_icon_wrapper">
                    <LuCloudUpload size={17} />
                  </div>
                  <div className="users_profile_empty_text">Upload Photo</div>
                </div>
              )}
            </Upload>
          </div>

          <div className="users_adduser_hero_meta">
            <div className="users_adduser_hero_title_row">
              <span className="users_adduser_hero_name">
                {profileName?.trim()
                  ? profileName
                  : editUserId
                    ? "User Profile"
                    : "Profile Picture"}
              </span>
              <Tag
                className={`role-status-tag ${
                  activeStatus === "Active"
                    ? "role-status-active"
                    : "role-status-inactive"
                }`}
                style={{ margin: 0 }}
              >
                <span className="role-status-dot" />
                {activeStatus}
              </Tag>
            </div>
            <div className="users_adduser_hero_desc">
              {viewUserId?.trim() ? (
                <span className="users_adduser_id_chip">ID: {viewUserId}</span>
              ) : null}
              <span>Supports JPG or PNG up to 5MB</span>
            </div>
          </div>
        </div>

        {/* Personal Details Card */}
        <div className="users_adduser_section_card">
          <div className="users_adduser_section_header">
            <div className="users_adduser_section_icon users_section_icon_indigo">
              <LuUser size={15} />
            </div>
            <div>
              <div className="users_adduser_section_title">Personal Details</div>
              <div className="users_adduser_section_sub">
                User identifier, display name, and mobile contact
              </div>
            </div>
          </div>
          <Row gutter={[16, 18]}>
            <Col span={8}>
              <CommonInputField
                label="User Id"
                required={true}
                height={"36px"}
                labelFontSize={"11px"}
                onChange={(e) => {
                  const val = e.target.value;
                  setViewUserId(val);
                  if (validationTrigger) {
                    setViewUserIdError(addressValidator(val));
                  }
                }}
                value={viewUserId}
                error={viewUserIdError}
                errorFontSize={"9px"}
                disableAutoCapitalize={true}
              />
            </Col>
            <Col span={8}>
              <CommonInputField
                label="Profile Name"
                required={true}
                height={"36px"}
                labelFontSize={"11px"}
                onChange={(e) => {
                  setProfileName(e.target.value);
                  if (validationTrigger) {
                    setProfileNameError(selectValidator(e.target.value));
                  }
                }}
                value={profileName}
                error={profileNameError}
                errorFontSize={"9px"}
                disableAutoCapitalize={true}
              />
            </Col>
            <Col span={8}>
              <CommonInputField
                label="Mobile"
                required={true}
                height={"36px"}
                labelFontSize={"11px"}
                onChange={(e) => {
                  setMobile(e.target.value);
                  if (validationTrigger) {
                    setMobileError(mobileValidator(e.target.value, "in"));
                  }
                }}
                value={mobile}
                error={mobileError}
                errorFontSize={"9px"}
              />
            </Col>
          </Row>
        </div>

        {/* Work Information Card */}
        <div className="users_adduser_section_card">
          <div className="users_adduser_section_header">
            <div className="users_adduser_section_icon users_section_icon_blue">
              <LuBriefcase size={15} />
            </div>
            <div>
              <div className="users_adduser_section_title">Work Information</div>
              <div className="users_adduser_section_sub">
                Assign region, branch, permissions role, and reporting users
              </div>
            </div>
          </div>
          <Row gutter={[16, 18]}>
            <Col span={12}>
              <CommonSelectField
                label="Region"
                required={true}
                height={"36px"}
                labelFontSize={"11px"}
                options={[
                  { id: 1, name: "Chennai" },
                  { id: 2, name: "Bangalore" },
                  { id: 3, name: "Hub" },
                ]}
                onChange={(e) => {
                  const value = e.target.value;
                  setRegionId(value);
                  if (value == 3) {
                    setBranchId(10);
                  } else {
                    setBranchId("");
                  }
                  getBranchesData(parseInt(value));
                  if (validationTrigger) {
                    setRegionError(selectValidator(value));
                  }
                }}
                value={regionId}
                error={regionError}
                errorFontSize={"9px"}
              />
            </Col>
            <Col span={12}>
              <CommonSelectField
                label="Branch"
                required={true}
                height={"36px"}
                labelFontSize={"11px"}
                options={branchOptions}
                onChange={(e) => {
                  setBranchId(e.target.value);
                  if (validationTrigger) {
                    setBranchIdError(selectValidator(e.target.value));
                  }
                }}
                value={branchId}
                error={branchIdError}
                disabled={regionId == 3}
                errorFontSize={"9px"}
              />
            </Col>
            <Col span={12} style={{ marginTop: "6px" }}>
              <CommonAntdMultiSelect
                label="Roles"
                height="34px"
                mandatory={true}
                options={rolesData}
                onChange={(value) => {
                  setUserRoles(value);
                  const is_sale_included = rolesData.some(
                    (role) =>
                      role.role_name === "Sale" && value.includes(role.role_id),
                  );
                  setIsSaleIncluded(is_sale_included);
                  if (validationTrigger) {
                    setUserRolesError(selectValidator(value));
                  }
                }}
                value={userRoles}
                error={userRolesError}
                errorFontSize={"9px"}
              />
            </Col>
            <Col span={12} style={{ marginTop: "6px" }}>
              <CommonAntdMultiSelect
                label="Assign Users"
                options={assignUsersData}
                onChange={(value) => {
                  setChildUsers(value);
                }}
                value={childUsers}
                error=""
                height="34px"
              />
            </Col>
          </Row>
        </div>

        {/* Security & Targets Card */}
        <div className="users_adduser_section_card" style={{ marginBottom: 12 }}>
          <div className="users_adduser_section_header">
            <div className="users_adduser_section_icon users_section_icon_emerald">
              <LuShieldCheck size={15} />
            </div>
            <div>
              <div className="users_adduser_section_title">
                Security & Targets
              </div>
              <div className="users_adduser_section_sub">
                Password credentials, account status{isSaleIncluded ? ", and sales target" : ""}
              </div>
            </div>
          </div>
          <Row gutter={[16, 20]}>
            <Col span={12}>
              <CommonOutlinedInput
                label="Password"
                type={showPassword ? "text" : "password"}
                required={true}
                height={"36px"}
                labelFontSize={"11px"}
                icon={
                  <>
                    {showPassword ? (
                      <FiEye
                        size={14}
                        color="gray"
                        style={{ cursor: "pointer" }}
                        onClick={() => setShowPassword(!showPassword)}
                      />
                    ) : (
                      <FiEyeOff
                        size={14}
                        color="gray"
                        style={{ cursor: "pointer" }}
                        onClick={() => setShowPassword(!showPassword)}
                      />
                    )}
                  </>
                }
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (validationTrigger) {
                    setPasswordError(passwordValidator(e.target.value));
                    setConfirmPasswordError(
                      confirmPasswordValidator(e.target.value, confirmPassword),
                    );
                  }
                }}
                value={password}
                error={passwordError}
                errorFontSize="9px"
                helperTextContainerStyle={{
                  position: "absolute",
                  bottom:
                    passwordError === "" ||
                    passwordError.includes("8 characters")
                      ? "-2px"
                      : "-18px",
                  width: "100%",
                }}
              />
            </Col>
            <Col span={12}>
              <CommonOutlinedInput
                label="Confirm Password"
                type={showConfirmPassword ? "text" : "password"}
                required={true}
                height={"36px"}
                labelFontSize={"11px"}
                icon={
                  <>
                    {showConfirmPassword ? (
                      <FiEye
                        size={14}
                        color="gray"
                        style={{ cursor: "pointer" }}
                        onClick={() =>
                          setShowConfirmPassword(!showConfirmPassword)
                        }
                      />
                    ) : (
                      <FiEyeOff
                        size={14}
                        color="gray"
                        style={{ cursor: "pointer" }}
                        onClick={() =>
                          setShowConfirmPassword(!showConfirmPassword)
                        }
                      />
                    )}
                  </>
                }
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (validationTrigger) {
                    setConfirmPasswordError(
                      confirmPasswordValidator(password, e.target.value),
                    );
                  }
                }}
                value={confirmPassword}
                error={confirmPasswordError}
                errorFontSize="9px"
                helperTextContainerStyle={{
                  position: "absolute",
                  bottom: "-2px",
                  width: "100%",
                }}
              />
            </Col>

            {isSaleIncluded && (
              <>
                <Col
                  span={12}
                  style={{
                    marginTop:
                      passwordError === "" ||
                      passwordError.includes("8 characters")
                        ? "0px"
                        : "12px",
                  }}
                >
                  <TargetMonthPicker
                    label="Target Month"
                    required={false}
                    height={"36px"}
                    labelFontSize={"11px"}
                    onChange={(value) => {
                      console.log(value, "monthhh");
                      setTargetMonth(value);
                      if (value) {
                        const [monthName, year] = value.split(" - ");
                        const selectedMonth = moment(
                          `${monthName} ${year}`,
                          "MMMM YYYY",
                        );
                        const startDate = selectedMonth
                          .clone()
                          .subtract(1, "month")
                          .date(26)
                          .format("YYYY-MM-DD");
                        const endDate = selectedMonth
                          .clone()
                          .date(25)
                          .format("YYYY-MM-DD");
                        setTargetMonthStartDate(startDate);
                        setTargetMonthEndDate(endDate);
                        console.log("Start Date:", startDate);
                        console.log("End Date:", endDate);
                      }
                    }}
                    value={targetMonth}
                    error=""
                    labelMarginTop="1px"
                  />
                </Col>
                <Col
                  span={12}
                  style={{
                    marginTop:
                      passwordError === "" ||
                      passwordError.includes("8 characters")
                        ? "0px"
                        : "12px",
                  }}
                >
                  <CommonOutlinedInput
                    label="Target"
                    type="number"
                    required={false}
                    height={"36px"}
                    labelFontSize={"11px"}
                    onChange={(e) => {
                      setTarget(e.target.value);
                    }}
                    value={target}
                    onInput={(e) => {
                      if (e.target.value.length > 10) {
                        e.target.value = e.target.value.slice(0, 10);
                      }
                    }}
                    icon={<LuIndianRupee size={14} />}
                  />
                </Col>
              </>
            )}

            <Col
              span={12}
              style={{
                marginTop:
                  !isSaleIncluded &&
                  passwordError &&
                  !passwordError.includes("8 characters")
                    ? "12px"
                    : "0px",
              }}
            >
              <CommonSelectField
                label={"Status"}
                height={"36px"}
                labelFontSize={"11px"}
                options={[
                  { id: "Active", name: "Active" },
                  { id: "In-Active", name: "In-Active" },
                ]}
                onChange={(e) => {
                  setActiveStatus(e.target.value);
                }}
                value={activeStatus}
              />
            </Col>
          </Row>
        </div>
        <div className="leadmanager_tablefiler_footer">
          <div className="leadmanager_submitlead_buttoncontainer">
            {buttonLoading ? (
              <button className="users_adddrawer_loadingcreatebutton">
                <CommonSpinner />
              </button>
            ) : (
              <button
                className="users_adddrawer_createbutton"
                onClick={handleSubmit}
              >
                {editUserId ? "Update" : "Create"}
              </button>
            )}
          </div>
        </div>
      </Drawer>

      <Modal
        open={previewOpen}
        title="Preview Profile"
        footer={null}
        onCancel={() => setPreviewOpen(false)}
      >
        <img alt="preview" style={{ width: "100%" }} src={previewImage} />
      </Modal>

      <Modal
        title="Assign Users and Role"
        open={isOpenRoleModal}
        onCancel={() => setIsOpenRoleModal(false)}
        footer={false}
        width="35%"
      ></Modal>

      {/* set modal */}
      <Modal
        title="Set Target"
        open={isOpenAssignTargetModal}
        onCancel={assignTargetReset}
        footer={[
          <Button
            key="cancel"
            onClick={assignTargetReset}
            className="leads_coursemodal_cancelbutton"
          >
            Cancel
          </Button>,

          targetLoader ? (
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
              onClick={handleSetTarget}
              className="leads_coursemodal_createbutton"
            >
              Set
            </Button>
          ),
        ]}
        width="32%"
      >
        <div style={{ marginTop: "20px" }}>
          <TargetMonthPicker
            label="Target Month"
            required={false}
            onChange={(value) => {
              console.log(value, "monthhh");
              setAssignTargetMonth(value);
              setAssignTargetMonthError(selectValidator(value));
              if (value) {
                const [monthName, year] = value.split(" - ");
                const selectedMonth = moment(
                  `${monthName} ${year}`,
                  "MMMM YYYY",
                );

                // Start date: 26th of previous month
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

                setAssignTargetMonthStartDate(startDate);
                setAssignTargetMonthEndDate(endDate);
              }
            }}
            value={assignTargetMonth}
            error={assignTargetMonthError}
            labelMarginTop="2px"
          />
        </div>

        <div style={{ marginTop: "30px", marginBottom: "20px" }}>
          <CommonOutlinedInput
            label="Target"
            type="number"
            required={false}
            onChange={(e) => {
              setAssignTargetValue(e.target.value);
              setAssignTargetValueError(selectValidator(e.target.value));
            }}
            value={assignTargetValue}
            onInput={(e) => {
              if (e.target.value.length > 10) {
                e.target.value = e.target.value.slice(0, 10);
              }
            }}
            icon={<LuIndianRupee size={16} />}
            error={assignTargetValueError}
          />
        </div>
      </Modal>

      {/* profile image modal */}
      <Modal
        title="Profile Image"
        open={isOpenProfileModal}
        onCancel={() => {
          setIsOpenProfileModal(false);
          setProfileImage("");
        }}
        footer={false}
        width="32%"
        className="customer_paymentscreenshot_modal"
      >
        <div style={{ overflow: "hidden", maxHeight: "100vh" }}>
          <PrismaZoom>
            {profileImage ? (
              <img
                src={`${profileImage}`}
                alt="payment screenshot"
                className="customer_paymentscreenshot_image"
              />
            ) : (
              "-"
            )}
          </PrismaZoom>
        </div>
      </Modal>

      <UserTrackDrawer
        isOpen={isOpenTrackDrawer}
        onClose={() => {
          setIsOpenTrackDrawer(false);
          setTrackUser(null);
        }}
        user={trackUser}
      />
    </div>
  );
}
