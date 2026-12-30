import React, { useState, useEffect } from "react";
import {
  Navigate,
  Route,
  Routes,
  useNavigate,
  useLocation,
} from "react-router-dom";
import { Col, Layout, Row, theme } from "antd";
import Logo from "../../assets/logo.png";
import Logo2 from "../../assets/a-logo.png";
import CustomHeader from "./CustomHeader";
import { HiOutlineMenuAlt3 } from "react-icons/hi";
import { message } from "antd";

import Login from "../Login/Login";
import SideMenu from "./SideMenu";

// Lead
import LiveLeadsPage from "../Lead/LiveLeadsPage";
import LeadManager from "../Lead/LeadManager";
import DirectLeadForm from "../Lead/DirectLeadForm";
import LeadFollowUp from "../Lead/LeadFollowUp";
import LeadFollowups from "../Followups/LeadFollowups";

// Bulk Search
import BulkSearch from "../BulkSearch/BulkSearch";

// Trainers
import Trainers from "../Trainers/Trainers";
import TrainerRegistration from "../Trainers/TrainerRegistration";
import Success from "../Trainers/Success";
import TrainerPayment from "../Trainers/TrainerPayment";

// Customers
import Customers from "../Customers/Customers";
import CustomerRegistration from "../Customers/CustomerRegistration";
import PendingFeesCustomers from "../Customers/Pending Fees/PendingFeesCustomers";

// Other
import Batches from "../Batches/Batches";
import Dashboard from "../Dashboard/Dashboard";
import Server from "../Server/Server";
import Settings from "../Settings/Settings";
import Reports from "../Reports/Reports";

import { onMessageListener } from "../../firebase";
import "./styles.css";
import WorkSheet from "../WorkSheet/WorkSheet";
import Helpdesk from "../Helpdesk/Helpdesk";
import Tickets from "../Helpdesk/Tickets";
import TrainerPaymentRequestPage from "../Trainers/TrainerPaymentRequestPage";
import RequestSuccess from "../Trainers/RequestSuccess";
import AcknowledgeClassCompletion from "../Trainers/AcknowledgeClassCompletion";
import Admissions from "../Admissions/Admissions";
import Accounts from "../Accounts/Accounts";
import BatchManagement from "../Batches/BatchManagement";
import PlacementMainTab from "../Placement/PlacementMainTab";
import Marketing from "../Marketing/Marketing";
import ServerAcknowledge from "../Server/ServerAcknowledge";
//New Reports
import NewReports from "../NewReports/NewReports";
import NewDashboard from "../NewDashboard/NewDashboard";
import OnlineTestPortal from "../OnlineTest/OnlineTestPortal";
import CandidateTestPage from "../OnlineTest/CandidateTestPage";
import CrmUserTestPage from "../OnlineTest/CrmUserTestPage";

const { Sider, Content, Header } = Layout;

export default function Pages() {
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);

  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  // Helper to detect public routes

  const isPublicRoute = (path) => {
    const lowerPath = path.toLowerCase();
    return (
      lowerPath === "/login" ||
      lowerPath.startsWith("/trainer-registration") ||
      lowerPath.startsWith("/trainer-payment-claim") ||
      lowerPath.startsWith("/customer-registration") ||
      lowerPath.startsWith("/direct-lead-form") ||
      lowerPath === "/success" ||
      lowerPath === "/claim-success" ||
      lowerPath.startsWith("/acknowledge-class-completion") ||
      lowerPath.startsWith("/acknowledge-server-request") ||
      lowerPath === "/helpdesk" ||
      lowerPath === "/online-test" ||
      lowerPath.startsWith("/online-test/")
    );
  };

  const isFullScreenPrivateRoute = (path) => {
    const lowerPath = path.toLowerCase();
    return lowerPath.startsWith("/take-assessment/");
  };

  // Token expiration listener
  useEffect(() => {
    const handleTokenExpire = () => {
      navigate("/login");
    };

    window.addEventListener("tokenExpireUpdated", handleTokenExpire);
    return () => {
      window.removeEventListener("tokenExpireUpdated", handleTokenExpire);
    };
  }, [navigate]);

  // 🔐 Auth Guard
  useEffect(() => {
    const token = localStorage.getItem("AccessToken");
    const path = location.pathname;

    // Public routes → no sidebar, no redirect
    if (isPublicRoute(path)) {
      setShowSidebar(false);
      return;
    }

    // Private routes → no token
    if (!token) {
      setShowSidebar(false);
      navigate("/login", { replace: true });
      return;
    }

    // Private routes → token exists
    if (isFullScreenPrivateRoute(path)) {
      setShowSidebar(false);
      return;
    }

    setShowSidebar(true);
  }, [location.pathname, navigate]);

  // Live lead foreground notifications
  useEffect(() => {
    const unsubscribe = onMessageListener((data) => {
      if (!data) return;

      // Uncomment below to show notification
      // message.open({
      //   type: "info",
      //   content: (
      //     <div
      //       style={{ cursor: "pointer" }}
      //       onClick={() => navigate("/leads", { state: "open live_leads" })}
      //     >
      //       <b>{data.title || "Notification"}</b>
      //       <div>{data.body}</div>
      //     </div>
      //   ),
      //   duration: 5,
      //   style: { bottom: 24, right: 24 },
      // });
    });

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, [navigate]);

  // Live lead background notifications via service worker
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      const handleSwMessage = (event) => {
        if (event.data?.type === "NAVIGATE") {
          navigate(event.data.url, { state: "open live_leads" });
        }
      };

      navigator.serviceWorker.addEventListener("message", handleSwMessage);
      return () => {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      };
    }
  }, [navigate]);

  // Render
  if (isPublicRoute(location.pathname)) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/trainer-registration/:trainer_id"
          element={<TrainerRegistration />}
        />
        <Route
          path="/trainer-payment-claim/:trainer_id/:payment_master_id"
          element={<TrainerPaymentRequestPage />}
        />
        <Route
          path="/customer-registration/:customer_id"
          element={<CustomerRegistration />}
        />
        <Route
          path="/direct-lead-form/:branch_id"
          element={<DirectLeadForm />}
        />
        <Route path="/direct-lead-form" element={<DirectLeadForm />} />
        <Route path="/success" element={<Success />} />
        <Route path="/claim-success" element={<RequestSuccess />} />
        <Route
          path="/acknowledge-class-completion/:customer_id/:status"
          element={<AcknowledgeClassCompletion />}
        />
        <Route
          path="/acknowledge-class-completion/:customer_id"
          element={<AcknowledgeClassCompletion />}
        />
        <Route
          path="/acknowledge-server-request/:server_trans_id/:customer_id/:status"
          element={<ServerAcknowledge />}
        />
        <Route
          path="/acknowledge-server-request/:server_trans_id/:customer_id"
          element={<ServerAcknowledge />}
        />
        <Route path="/helpdesk" element={<Helpdesk />} />
        <Route path="/online-test" element={<CandidateTestPage />} />
        <Route path="/online-test/:testCode" element={<CandidateTestPage />} />
      </Routes>
    );
  }

  // Full-screen private layout (e.g., CRM User taking an assessment without sidebar)
  if (isFullScreenPrivateRoute(location.pathname)) {
    const token = localStorage.getItem("AccessToken");
    if (!token) return null;
    return (
      <Routes>
        <Route
          path="/take-assessment/:testCode"
          element={<CrmUserTestPage />}
        />
      </Routes>
    );
  }

  // Private layout
  if (!showSidebar && !isPublicRoute(location.pathname)) return null;

  const siderWidth = collapsed ? 80 : 210;

  return (
    <Layout style={{ height: "100vh" }}>
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        width={210}
        style={{
          position: "fixed",
          height: "100vh",
          left: 0,
          top: 0,
          bottom: 0,
          zIndex: 1,
        }}
      >
        <Row className="pages_sidebarlogoContainer">
          <Col span={15} className="pages_sidebarlogo_col">
            {collapsed ? (
              <img src={Logo2} style={{ width: "22px" }} />
            ) : (
              <img src={Logo} style={{ width: "92px" }} />
            )}
          </Col>
          <Col span={9} className="pages_sidebarlogo_col">
            <div
              className={
                collapsed
                  ? "pages_collapseicon_collapsedcontainer"
                  : "pages_collapseicon_container"
              }
              onClick={() => setCollapsed(!collapsed)}
            >
              <HiOutlineMenuAlt3 color="#333" size={21} />
            </div>
          </Col>
        </Row>
        <SideMenu />
      </Sider>

      <Layout style={{ marginLeft: siderWidth }}>
        <Header
          style={{
            padding: 0,
            background: colorBgContainer,
            position: "fixed",
            left: siderWidth,
            width: `calc(100% - ${siderWidth}px)`,
            zIndex: 100,
            transition: "all 0.3s ease-in-out",
          }}
        >
          <CustomHeader />
        </Header>

        <Content
          style={{
            borderTopLeftRadius: "24px",
            padding: 24,
            minHeight: 280,
            background: colorBgContainer,
            borderRadius: borderRadiusLG,
            marginTop: "60px",
          }}
        >
          <Routes>
            <Route element={<NewDashboard />} path="/dashboard" />
            <Route
              element={<Navigate to="/dashboard" replace />}
              path="/analytics-dashboard"
            />
            <Route
              element={<Navigate to="/leads/lead-manager" />}
              path="/leads"
            />
            <Route
              element={<Navigate to="/leads/lead-manager" />}
              path="/leads/add-lead"
            />
            <Route element={<LiveLeadsPage />} path="/live-leads" />
            <Route element={<LeadManager />} path="/presales" />
            <Route element={<LeadFollowups />} path="/followups" />
            <Route element={<LeadFollowUp />} path="/lead-followup" />
            <Route element={<BulkSearch />} path="/bulk-search" />
            <Route element={<Admissions />} path="/admissions" />
            <Route element={<Customers />} path="/postsales" />
            <Route
              element={<PendingFeesCustomers />}
              path="/fee-pending-customers"
            />
            <Route element={<BatchManagement />} path="/batchmanagement" />
            <Route element={<Trainers />} path="/trainers" />
            <Route element={<TrainerPayment />} path="/trainer-payment" />
            <Route element={<Server />} path="/server" />
            <Route element={<Settings />} path="/settings" />
            <Route
              element={<Navigate to="/reports/pre-sales" replace />}
              path="/reports"
            />
            <Route
              element={<NewReports initialReport="presales" />}
              path="/reports/pre-sales"
            />
            <Route
              element={<NewReports initialReport="admissions" />}
              path="/reports/admissions"
            />
            <Route
              element={<NewReports initialReport="postsales" />}
              path="/reports/post-sales"
            />
            <Route
              element={<NewReports initialReport="accounts" />}
              path="/reports/accounts"
            />
            <Route
              element={<NewReports initialReport="trainer_payments" />}
              path="/reports/trainer-payments"
            />
            <Route
              element={<NewReports initialReport="server" />}
              path="/reports/server"
            />
            <Route
              element={<NewReports initialReport="tickets" />}
              path="/reports/tickets"
            />
            <Route
              element={<TrainerRegistration />}
              path="/trainer-registration"
            />
            <Route
              element={<TrainerPaymentRequestPage />}
              path="/trainer-payment-claim/:trainer_id/:payment_master_id"
            />
            <Route element={<Tickets />} path="/tickets" />
            <Route element={<WorkSheet />} path="/react-worksheet" />
            <Route element={<Accounts />} path="/accounts" />
            <Route element={<PlacementMainTab />} path="/placement" />
            <Route element={<Marketing />} path="/marketing" />
            <Route element={<Marketing />} path="/whatsapp-campaigns" />
            <Route element={<Marketing />} path="/marketing/campaigns" />
            <Route element={<NewReports />} path="/newreports" />
            <Route element={<OnlineTestPortal />} path="/assessments" />
            <Route element={<Navigate to={"/dashboard"} />} path="*" />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}
