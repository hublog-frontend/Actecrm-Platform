import React, { useState, useEffect } from "react";
import { FaWhatsapp } from "react-icons/fa";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Menu } from "antd";
import { PiUsersThreeBold, PiHandCoins } from "react-icons/pi";
import {
  MdOutlineGroupAdd,
  MdOutlineCampaign,
  MdOutlineQuiz,
  MdOutlineInsights,
  MdOutlineNotificationsActive,
} from "react-icons/md";
import { FaChalkboardTeacher, FaHandshake } from "react-icons/fa";
import { FaRegHandshake } from "react-icons/fa";
import { IoServerOutline } from "react-icons/io5";
import { IoSettingsOutline } from "react-icons/io5";
import { MdOutlinePendingActions } from "react-icons/md";
import { IoSearch } from "react-icons/io5";
import { TbReport } from "react-icons/tb";
import { TbSchool } from "react-icons/tb";
import { BiRupee } from "react-icons/bi";
import { IoTicketOutline } from "react-icons/io5";
import { FiUsers } from "react-icons/fi";
import { FaIndianRupeeSign, FaMoneyBillWave } from "react-icons/fa6";
import {
  HiOutlineAcademicCap,
  HiOutlineClipboardDocumentCheck,
  HiOutlineServerStack,
} from "react-icons/hi2";
import {
  getLiveLeadCountOnly,
  getRegions,
  getTableColumns,
  getUserDownline,
  getUserPermissions,
  getUsers,
} from "../ApiService/action";
import { useDispatch, useSelector } from "react-redux";
import {
  storeChildUsers,
  storeDownlineUsers,
  storeGlobalRegionsList,
  storeloginUserProfileBase64,
  storeUserPermissions,
} from "../Redux/Slice";

export default function SideMenu() {
  const navigate = useNavigate();
  const location = useLocation("");
  const dispatch = useDispatch();
  const permissions = useSelector((state) => state.userpermissions);

  const [selectedKey, setSelectedKey] = useState("");
  const [liveLeadCount, setLiveLeadCount] = useState(0);
  const [sideMenuOptions, setSideMenuOptions] = useState({
    dashboard: {
      title: "Dashboard",
      icon: <MdOutlineInsights size={17} />,
      path: "dashboard",
    },
    liveLeads: {
      title: "Live Leads",
      icon: <MdOutlineNotificationsActive size={17} />,
      path: "live-leads",
    },
    presales: {
      title: "My Lead",
      icon: <PiHandCoins size={17} />,
      path: "presales",
    },
    followups: {
      title: "Follow-ups",
      icon: <MdOutlinePendingActions size={17} />,
      path: "followups",
    },
    admissions: {
      title: "Admissions",
      icon: <TbSchool size={17} />,
      path: "admissions",
    },
    postsales: {
      title: "Post Sales",
      icon: <PiUsersThreeBold size={17} />,
      path: "postsales",
    },
    batchmanagement: {
      title: "Batch Management",
      icon: <MdOutlineGroupAdd size={17} />,
      path: "batchmanagement",
    },
    accounts: {
      title: "Accounts",
      icon: <BiRupee size={17} />,
      path: "accounts",
    },
    server: {
      title: "Server",
      icon: <IoServerOutline size={17} />,
      path: "server",
    },
    placement: {
      title: "Placement",
      icon: <FaRegHandshake size={17} />,
      path: "placement",
    },
    trainers: {
      title: "Trainers",
      icon: <FaChalkboardTeacher size={17} />,
      path: "trainers",
    },
    trainerPayment: {
      title: "Trainer Payment",
      icon: <FaChalkboardTeacher size={17} />,
      path: "trainer-payment",
    },
    bulkSearch: {
      title: "Bulk Search",
      icon: <IoSearch size={17} />,
      path: "bulk-search",
    },
    reports: {
      title: "Reports",
      icon: <TbReport size={17} />,
      path: "reports",
      children: [
        {
          title: "Pre-Sales Report",
          path: "reports/pre-sales",
          permission: "Pre-Sales Report",
          icon: <FiUsers size={15} />,
        },
        {
          title: "Admissions Report",
          path: "reports/admissions",
          permission: "Admission Report",
          icon: <HiOutlineAcademicCap size={16} />,
        },
        {
          title: "Post-Sales Report",
          path: "reports/post-sales",
          permission: "Post-Sales Report",
          icon: <HiOutlineClipboardDocumentCheck size={16} />,
        },
        {
          title: "Accounts Report",
          path: "reports/accounts",
          permission: "Accounts Report",
          icon: <FaIndianRupeeSign size={14} />,
        },
        {
          title: "Trainer Payments",
          path: "reports/trainer-payments",
          permission: "Trainer Payment Report",
          icon: <FaMoneyBillWave size={15} />,
        },
        {
          title: "Server Report",
          path: "reports/server",
          permission: "Server Report",
          icon: <HiOutlineServerStack size={16} />,
        },
        {
          title: "Tickets Report",
          path: "reports/tickets",
          permission: "Tickets Report",
          icon: <IoTicketOutline size={15} />,
        },
      ],
    },
    tickets: {
      title: "Tickets",
      icon: <IoTicketOutline size={17} />,
      path: "tickets",
    },
    marketing: {
      title: "Marketing",
      icon: <MdOutlineCampaign size={17} />,
      path: "marketing",
    },
    settings: {
      title: "Settings",
      icon: <IoSettingsOutline size={17} />,
      path: "settings",
    },
    // assessments: {
    //   title: "Assessments",
    //   icon: <MdOutlineQuiz size={17} />,
    //   path: "assessments",
    // },
  });

  const nonChangeMenuOptions = {
    dashboard: {
      title: "Dashboard",
      icon: <MdOutlineInsights size={17} />,
      path: "dashboard",
    },
    liveLeads: {
      title: "Live Leads",
      icon: <MdOutlineNotificationsActive size={17} />,
      path: "live-leads",
    },
    presales: {
      title: "My Lead",
      icon: <PiHandCoins size={17} />,
      path: "presales",
    },
    followups: {
      title: "Follow-ups",
      icon: <MdOutlinePendingActions size={17} />,
      path: "followups",
    },
    admissions: {
      title: "Admissions",
      icon: <TbSchool size={17} />,
      path: "admissions",
    },
    postsales: {
      title: "Post Sales",
      icon: <PiUsersThreeBold size={17} />,
      path: "postsales",
    },
    batchmanagement: {
      title: "Batch Management",
      icon: <MdOutlineGroupAdd size={17} />,
      path: "batchmanagement",
    },
    accounts: {
      title: "Accounts",
      icon: <BiRupee size={17} />,
      path: "accounts",
    },
    server: {
      title: "Server",
      icon: <IoServerOutline size={17} />,
      path: "server",
    },
    placement: {
      title: "Placement",
      icon: <FaRegHandshake size={17} />,
      path: "placement",
    },
    trainers: {
      title: "Trainers",
      icon: <FaChalkboardTeacher size={17} />,
      path: "trainers",
    },
    trainerPayment: {
      title: "Trainer Payment",
      icon: <FaChalkboardTeacher size={17} />,
      path: "trainer-payment",
    },
    bulkSearch: {
      title: "Bulk Search",
      icon: <IoSearch size={17} />,
      path: "bulk-search",
    },
    reports: {
      title: "Reports",
      icon: <TbReport size={17} />,
      path: "reports",
      children: [
        {
          title: "Pre-Sales Report",
          path: "reports/pre-sales",
          permission: "Pre-Sales Report",
          icon: <FiUsers size={15} />,
        },
        {
          title: "Admissions Report",
          path: "reports/admissions",
          permission: "Admission Report",
          icon: <HiOutlineAcademicCap size={16} />,
        },
        {
          title: "Post-Sales Report",
          path: "reports/post-sales",
          permission: "Post-Sales Report",
          icon: <HiOutlineClipboardDocumentCheck size={16} />,
        },
        {
          title: "Accounts Report",
          path: "reports/accounts",
          permission: "Accounts Report",
          icon: <FaIndianRupeeSign size={14} />,
        },
        {
          title: "Trainer Payments",
          path: "reports/trainer-payments",
          permission: "Trainer Payment Report",
          icon: <FaMoneyBillWave size={15} />,
        },
        {
          title: "Server Report",
          path: "reports/server",
          permission: "Server Report",
          icon: <HiOutlineServerStack size={16} />,
        },
        {
          title: "Tickets Report",
          path: "reports/tickets",
          permission: "Tickets Report",
          icon: <IoTicketOutline size={15} />,
        },
      ],
    },
    tickets: {
      title: "Tickets",
      icon: <IoTicketOutline size={17} />,
      path: "tickets",
    },
    marketing: {
      title: "Marketing",
      icon: <MdOutlineCampaign size={17} />,
      path: "marketing",
    },
    settings: {
      title: "Settings",
      icon: <IoSettingsOutline size={17} />,
      path: "settings",
    },
    // assessments: {
    //   title: "Assessments",
    //   icon: <MdOutlineQuiz size={17} />,
    //   path: "assessments",
    // },
  };

  useEffect(() => {
    let updatedMenu = { ...nonChangeMenuOptions };

    if (!permissions.includes("Dashboard Page")) {
      delete updatedMenu.dashboard;
    }

    // Remove Trainers if permission is not present
    if (!permissions.includes("Lead Manager Page")) {
      delete updatedMenu.liveLeads;
      delete updatedMenu.presales;
      delete updatedMenu.followups;
    } else if (!permissions.includes("Add Lead Button")) {
      delete updatedMenu.liveLeads;
    }

    if (!permissions.includes("Admissions Page")) {
      delete updatedMenu.admissions;
    }

    if (!permissions.includes("Accounts Page")) {
      delete updatedMenu.accounts;
    }

    if (!permissions.includes("Server Page")) {
      delete updatedMenu.server;
    }

    if (!permissions.includes("Placement Page")) {
      delete updatedMenu.placement;
    }

    if (!permissions.includes("Trainers Page")) {
      delete updatedMenu.trainers;
    }

    if (!permissions.includes("Trainer Payment Page")) {
      delete updatedMenu.trainerPayment;
    }

    if (!permissions.includes("Bulk Search Page")) {
      delete updatedMenu.bulkSearch;
    }

    if (!permissions.includes("Reports Page")) {
      delete updatedMenu.reports;
    } else if (updatedMenu.reports?.children) {
      const allowedReports = updatedMenu.reports.children.filter(
        (c) => !c.permission || permissions.includes(c.permission),
      );
      if (allowedReports.length === 0) {
        delete updatedMenu.reports;
      } else {
        updatedMenu.reports = {
          ...updatedMenu.reports,
          children: allowedReports,
        };
      }
    }

    if (!permissions.includes("Marketing Page")) {
      delete updatedMenu.marketing;
    }

    if (!permissions.includes("Settings Page")) {
      delete updatedMenu.settings;
    }

    // if (!permissions.includes("Assessments Page")) {
    //   delete updatedMenu.assessments;
    // }

    setSideMenuOptions(updatedMenu);
  }, [permissions]);

  useEffect(() => {
    const pathName = location.pathname.substring(1);
    setSelectedKey(pathName);
  }, [location.pathname]);

  useEffect(() => {
    getUserData();
    fetchLiveLeadCount();

    const handleRefreshCount = () => {
      fetchLiveLeadCount();
    };
    const handleCountUpdated = (e) => {
      if (typeof e?.detail === "number") {
        setLiveLeadCount(e.detail);
      }
    };

    window.addEventListener("refreshLiveLeads", handleRefreshCount);
    window.addEventListener("socket_notification", handleRefreshCount);
    window.addEventListener("liveLeadCountUpdated", handleCountUpdated);
    return () => {
      window.removeEventListener("refreshLiveLeads", handleRefreshCount);
      window.removeEventListener("socket_notification", handleRefreshCount);
      window.removeEventListener("liveLeadCountUpdated", handleCountUpdated);
    };
  }, []);

  const fetchLiveLeadCount = async () => {
    try {
      const response = await getLiveLeadCountOnly();
      const count = response?.data?.data?.web_lead_count ?? 0;
      setLiveLeadCount(Number(count));
    } catch (error) {
      console.log("sidebar live lead count error", error);
    }
  };

  const getUserData = async () => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = JSON.parse(getLoginUserDetails);

    try {
      // First API
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = JSON.parse(getLoginUserDetails);

      const firstPayload = {
        keyword: convertAsJson?.view_user_id,
        include_profile_image: true,
      };
      const loginUserResponse = await getUsers(firstPayload);
      console.log("loginUserResponse", loginUserResponse);
      const loginUserData = loginUserResponse?.data?.data?.data?.[0] || null;
      dispatch(storeloginUserProfileBase64(loginUserData?.profile_image));
      // Second API
      const downlineResponse = await getUserDownline(convertAsJson?.user_id);

      console.log("user downline response", downlineResponse);

      const child_users = downlineResponse?.data?.data?.child_users || [];

      const downline_users = downlineResponse?.data?.data?.downline_users || [];

      const user_roles = downlineResponse?.data?.data?.roles || [];

      dispatch(storeChildUsers(child_users));
      dispatch(storeDownlineUsers(downline_users));

      // Third API
      const permissionPayload = {
        role_ids: user_roles,
      };

      const permissionResponse = await getUserPermissions(permissionPayload);

      console.log("user permissions response", permissionResponse);

      const permission = permissionResponse?.data?.data || [];

      const updateData = permission.map((item) => item.permission_name);

      dispatch(storeUserPermissions(updateData));

      let updatedMenu = { ...nonChangeMenuOptions };

      if (!updateData.includes("Dashboard Page")) {
        delete updatedMenu.dashboard;
      }

      if (!updateData.includes("Lead Manager Page")) {
        delete updatedMenu.liveLeads;
        delete updatedMenu.presales;
        delete updatedMenu.followups;
      } else if (!updateData.includes("Add Lead Button")) {
        delete updatedMenu.liveLeads;
      }

      if (!permissions.includes("Admissions Page")) {
        delete updatedMenu.admissions;
      }

      if (!permissions.includes("Accounts Page")) {
        delete updatedMenu.accounts;
      }

      if (!permissions.includes("Server Page")) {
        delete updatedMenu.server;
      }

      if (!permissions.includes("Placement Page")) {
        delete updatedMenu.placement;
      }

      if (!updateData.includes("Trainers Page")) {
        delete updatedMenu.trainers;
      }

      if (!updateData.includes("Trainer Payment Page")) {
        delete updatedMenu.trainerPayment;
      }

      if (!updateData.includes("Bulk Search Page")) {
        delete updatedMenu.bulkSearch;
      }

      if (!updateData.includes("Reports Page")) {
        delete updatedMenu.reports;
      } else if (updatedMenu.reports?.children) {
        const allowedReports = updatedMenu.reports.children.filter(
          (c) => !c.permission || updateData.includes(c.permission),
        );
        if (allowedReports.length === 0) {
          delete updatedMenu.reports;
        } else {
          updatedMenu.reports = {
            ...updatedMenu.reports,
            children: allowedReports,
          };
        }
      }

      if (!updateData.includes("Marketing Page")) {
        delete updatedMenu.marketing;
      }

      if (!updateData.includes("Settings Page")) {
        delete updatedMenu.settings;
      }

      // if (!updateData.includes("Assessments Page")) {
      //   delete updatedMenu.assessments;
      // }

      setSideMenuOptions(updatedMenu);

      // Fourth API
      const regionResponse = await getRegions();
      dispatch(storeGlobalRegionsList(regionResponse?.data?.data || []));
    } catch (error) {
      dispatch(storeChildUsers([]));
      dispatch(storeDownlineUsers([]));
      dispatch(storeUserPermissions([]));
      dispatch(storeGlobalRegionsList([]));
      console.log("user data error", error);
    }
  };

  const renderMenuItems = (menuConfig) => {
    const orderedKeys = [
      "dashboard",
      "liveLeads",
      "presales",
      "followups",
      "admissions",
      "postsales",
      "batchmanagement",
      "accounts",
      "server",
      "placement",
      "trainers",
      "trainerPayment",
      "bulkSearch",
      "reports",
      "tickets",
      "marketing",
      "settings",
      "assessments",
    ];
    const entries = orderedKeys
      .filter((k) => menuConfig[k])
      .map((k) => [k, menuConfig[k]]);

    return entries.map(([key, item]) => {
      if (item.children) {
        return {
          key: item.path || key,
          icon: item.icon,
          label: item.title,
          children: item.children.map((child) => ({
            key: child.path,
            icon: child.icon,
            label: (
              <Link
                to={`/${child.path}`}
                title={child.title}
                style={{
                  fontWeight: 400,
                  display: "block",
                  width: "100%",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {child.title}
              </Link>
            ),
          })),
        };
      }
      return {
        key: item.path,
        icon: item.icon,
        label: (
          <Link
            to={`/${item.path}`}
            title={item.title}
            style={{
              fontWeight: 400,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              width: "100%",
              minWidth: 0,
              gap: "8px",
            }}
            onClick={(e) => {
              if (
                item.path === "admissions" &&
                !permissions.includes("Admissions Page")
              ) {
                e.preventDefault();
              }
            }}
          >
            <span
              style={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
                minWidth: 0,
                flex: 1,
              }}
            >
              {item.title}
            </span>
            {item.path === "live-leads" && (
              <span
                style={{
                  minWidth: "20px",
                  height: "18px",
                  padding: "0 6px",
                  borderRadius: "999px",
                  backgroundColor: "#ef4444",
                  color: "#ffffff",
                  fontSize: "10.5px",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  lineHeight: 1,
                }}
              >
                {liveLeadCount}
              </span>
            )}
          </Link>
        ),
      };
    });
  };

  const handleMenuClick = (e) => {
    // <Link> inside the menu item already handles navigation when clicked
    if (e.domEvent?.target?.closest("a")) return;
    const targetPath = `/${e.key}`;
    if (location.pathname !== targetPath) {
      navigate(targetPath);
    }
  };

  return (
    <Menu
      mode="inline"
      selectedKeys={[selectedKey]}
      defaultOpenKeys={["leads"]}
      items={renderMenuItems(sideMenuOptions)}
      onClick={handleMenuClick}
      style={{ backgroundColor: "rgb(91 105 202 / 0%)", borderRight: "none" }} // 👈 Add this
      forceSubMenuRender={true}
    />
  );
}
