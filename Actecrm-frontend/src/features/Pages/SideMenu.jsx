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
import {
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
  const [sideMenuOptions, setSideMenuOptions] = useState({
    dashboard: {
      title: "Dashboard",
      icon: <MdOutlineInsights size={17} />,
      path: "dashboard",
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
      delete updatedMenu.presales;
      delete updatedMenu.followups;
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
  }, []);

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
        delete updatedMenu.presales;
        delete updatedMenu.followups;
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
            label: child.title,
          })),
        };
      }
      return {
        key: item.path,
        icon: item.icon,
        label: (
          <Link
            to={`/${item.path}`}
            style={{ fontWeight: 400 }}
            onClick={(e) => {
              if (
                item.path === "admissions" &&
                !permissions.includes("Admissions Page")
              ) {
                e.preventDefault();
              }
            }}
          >
            {item.title}
          </Link>
        ),
      };
    });
  };

  const handleMenuClick = (e) => {
    navigate(`/${e.key}`);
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
