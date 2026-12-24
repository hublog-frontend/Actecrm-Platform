import React, { useState, useEffect, useRef, useMemo } from "react";
import "./styles.css";
import {
  Button,
  Col,
  Divider,
  Row,
  Tooltip,
  Skeleton,
  Dropdown,
  Switch,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import {
  getBranches,
  getUsersByTheirRole,
  getAccountsReportsCounts,
} from "../ApiService/action";
import dayjs from "dayjs";
import * as XLSX from "xlsx";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import {
  FiArrowLeft,
  FiArrowUp,
  FiArrowDown,
  FiDownload,
  FiFileText,
  FiTable,
  FiTrendingUp,
  FiClock,
  FiAlertCircle,
  FiAlertOctagon,
  FiCheckCircle,
  FiBarChart2,
  FiCreditCard,
  FiLayers,
} from "react-icons/fi";
import AccountsDetailsReport from "./AccountsDetailsReport";
import { FaRupeeSign } from "react-icons/fa";
import { LuIndianRupee, LuRefreshCw, LuLandmark } from "react-icons/lu";
import {
  HiOutlineClipboardDocumentCheck,
  HiOutlineSparkles,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { TbReportAnalytics, TbTargetArrow } from "react-icons/tb";
import {
  getThisMonthDateRange,
  getFormattedDateString,
} from "../Common/Validation";
import { CommonMessage } from "../Common/CommonMessage";
import CommonMultiSelectField from "../Common/CommonMultiSelectField";
import moment from "moment";
import { useSelector } from "react-redux";
import CommonSelectField from "../Common/CommonSelectField";

const PAYMENT_MODE_CONFIG = [
  { id: 1, key: "cash", name: "Cash", color: "#059669" },
  { id: 12, key: "card_pos", name: "Card (POS)", color: "#0891b2" },
  { id: 4, key: "upi", name: "UPI", color: "#0284c7" },
  { id: 5, key: "razorPay", name: "Razorpay", color: "#4f46e5" },
  { id: 13, key: "bank", name: "Bank", color: "#7c3aed" },
];

const SUB_PAYMENT_BANK_CONFIG = [
  { key: "razorPay_upi", name: "Razorpay UPI", parent: "UPI" },
  { key: "razorPay", name: "Razorpay", parent: "Razorpay" },
  { key: "sbi_gpay", name: "SBI GPay", parent: "UPI" },
  { key: "kotak_blr", name: "Kotak BLR", parent: "Bank" },
  { key: "cash", name: "Cash", parent: "Cash" },
  { key: "sbi_blr", name: "SBI BLR", parent: "Bank" },
  { key: "hdfc", name: "HDFC Bank", parent: "Bank" },
  { key: "sbi_pos", name: "SBI POS", parent: "POS" },
  { key: "razorPay_pos", name: "Razorpay POS", parent: "POS" },
  { key: "bandhan", name: "Bandhan Bank", parent: "Bank" },
  { key: "sbi", name: "SBI Bank", parent: "Bank" },
  { key: "bandhan_blr", name: "Bandhan BLR", parent: "Bank" },
];

const formatFallbackPaymentLabel = (rawKey) =>
  String(rawKey || "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .trim();

const USER_PROGRESS_BAR_COLOR = "rgb(2, 132, 199)";

const DEFAULT_ACCOUNTS_REGIONS = [
  {
    region: "Bangalore",
    region_id: 2,
    total: "0.00",
    total_customer_count: 0,
    branches: [
      {
        branch_id: 2,
        branch_name: "BTM Layout",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "BNG9001",
            view_user_id: "BNG9001",
            user_name: "Divesh",
            amount: "0.00",
          },
          {
            user_id: "BNG9003",
            view_user_id: "BNG9003",
            user_name: "Ashwini",
            amount: "0.00",
          },
          {
            user_id: "BNG9004",
            view_user_id: "BNG9004",
            user_name: "BTM Bm Open",
            amount: "0.00",
          },
          {
            user_id: "BNG9006",
            view_user_id: "BNG9006",
            user_name: "Sudharshan",
            amount: "0.00",
          },
          {
            user_id: "BNG9013",
            view_user_id: "BNG9013",
            user_name: "Ajay",
            amount: "0.00",
          },
          {
            user_id: "BNG9018",
            view_user_id: "BNG9018",
            user_name: "Faizun Banu",
            amount: "0.00",
          },
        ],
      },
      {
        branch_id: 3,
        branch_name: "Electronic city",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "BNG9007",
            view_user_id: "BNG9007",
            user_name: "Rukshitha",
            amount: "0.00",
          },
          {
            user_id: "BNG9015",
            view_user_id: "BNG9015",
            user_name: "Srinivas",
            amount: "0.00",
          },
          {
            user_id: "BNG9017",
            view_user_id: "BNG9017",
            user_name: "Satheesh Pandian",
            amount: "0.00",
          },
          {
            user_id: "BNG9023",
            view_user_id: "BNG9023",
            user_name: "Revathi",
            amount: "0.00",
          },
          {
            user_id: "BNG9025",
            view_user_id: "BNG9025",
            user_name: "SHANTHNU",
            amount: "0.00",
          },
        ],
      },
      {
        branch_id: 4,
        branch_name: "Marathahalli",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "BNG9005",
            view_user_id: "BNG9005",
            user_name: "Rasheetha",
            amount: "0.00",
          },
          {
            user_id: "BNG9009",
            view_user_id: "BNG9009",
            user_name: "Meherriya Dholi",
            amount: "0.00",
          },
          {
            user_id: "BNG9010",
            view_user_id: "BNG9010",
            user_name: "Kavin",
            amount: "0.00",
          },
          {
            user_id: "BNG9011",
            view_user_id: "BNG9011",
            user_name: "Sampath",
            amount: "0.00",
          },
        ],
      },
      {
        branch_id: 14,
        branch_name: "Rajaji Nagar",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "BNG9008",
            view_user_id: "BNG9008",
            user_name: "Suma Sunderraj",
            amount: "0.00",
          },
          {
            user_id: "BNG9012",
            view_user_id: "BNG9012",
            user_name: "Mala Varadhan",
            amount: "0.00",
          },
          {
            user_id: "BNG9016",
            view_user_id: "BNG9016",
            user_name: "Maria",
            amount: "0.00",
          },
          {
            user_id: "BNG9019",
            view_user_id: "BNG9019",
            user_name: "RAJ - Open",
            amount: "0.00",
          },
          {
            user_id: "BNG9022",
            view_user_id: "BNG9022",
            user_name: "RJN - HR ",
            amount: "0.00",
          },
        ],
      },
      {
        branch_id: 16,
        branch_name: "Kalyan Nagar",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "BNG9026",
            view_user_id: "BNG9026",
            user_name: "Praveena",
            amount: "0.00",
          },
          {
            user_id: "BNG9027",
            view_user_id: "BNG9027",
            user_name: "Mohammed Simaal",
            amount: "0.00",
          },
          {
            user_id: "BNG9028",
            view_user_id: "BNG9028",
            user_name: "PAUL FINNY",
            amount: "0.00",
          },
          {
            user_id: "BNG9029",
            view_user_id: "BNG9029",
            user_name: "Sreenidhi",
            amount: "0.00",
          },
          {
            user_id: "BNG9030",
            view_user_id: "BNG9030",
            user_name: "Harshitha ",
            amount: "0.00",
          },
        ],
      },
    ],
  },
  {
    region: "Chennai",
    region_id: 1,
    total: "0.00",
    total_customer_count: 0,
    branches: [
      {
        branch_id: 1,
        branch_name: "Anna Nagar",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "CHN7006",
            view_user_id: "CHN7006",
            user_name: "RSM - 2",
            amount: "0.00",
          },
          {
            user_id: "CHN7007",
            view_user_id: "CHN7007",
            user_name: "Asra Banu",
            amount: "0.00",
          },
          {
            user_id: "CHN7012",
            view_user_id: "CHN7012",
            user_name: "Yogalakshmi",
            amount: "0.00",
          },
          {
            user_id: "CHN7013",
            view_user_id: "CHN7013",
            user_name: "MRUDULLA",
            amount: "0.00",
          },
          {
            user_id: "CHN7017",
            view_user_id: "CHN7017",
            user_name: "Abinash",
            amount: "0.00",
          },
          {
            user_id: "CHN7018",
            view_user_id: "CHN7018",
            user_name: "Vinoth",
            amount: "0.00",
          },
        ],
      },
      {
        branch_id: 5,
        branch_name: "OMR",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "CHN7009",
            view_user_id: "CHN7009",
            user_name: "Manikandan T",
            amount: "0.00",
          },
          {
            user_id: "CHN7010",
            view_user_id: "CHN7010",
            user_name: "Nandha Kumar",
            amount: "0.00",
          },
          {
            user_id: "CHN7014",
            view_user_id: "CHN7014",
            user_name: "Manikandan T",
            amount: "0.00",
          },
          {
            user_id: "CHN7015",
            view_user_id: "CHN7015",
            user_name: "Vishnuvardhan",
            amount: "0.00",
          },
          {
            user_id: "CHN7016",
            view_user_id: "CHN7016",
            user_name: "Sai Lingam",
            amount: "0.00",
          },
          {
            user_id: "CHN7021",
            view_user_id: "CHN7021",
            user_name: "Rithika",
            amount: "0.00",
          },
        ],
      },
      {
        branch_id: 8,
        branch_name: "Velachery",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "CHN7002",
            view_user_id: "CHN7002",
            user_name: "Richard",
            amount: "0.00",
          },
          {
            user_id: "CHN7003",
            view_user_id: "CHN7003",
            user_name: "Priya",
            amount: "0.00",
          },
          {
            user_id: "CHN7004",
            view_user_id: "CHN7004",
            user_name: "Vignesh",
            amount: "0.00",
          },
          {
            user_id: "CHN7005",
            view_user_id: "CHN7005",
            user_name: "Prashanth",
            amount: "0.00",
          },
          {
            user_id: "CHN7008",
            view_user_id: "CHN7008",
            user_name: "Vlcy RA Open",
            amount: "0.00",
          },
          {
            user_id: "CHN7019",
            view_user_id: "CHN7019",
            user_name: "Logesh",
            amount: "0.00",
          },
        ],
      },
    ],
  },
  {
    region: "Hub",
    region_id: 3,
    total: "0.00",
    total_customer_count: 0,
    branches: [
      {
        branch_id: 10,
        branch_name: "Virtual",
        total: "0.00",
        customer_count: 0,
        users: [
          {
            user_id: "HUB8001",
            view_user_id: "HUB8001",
            user_name: "ASIRDASS ISAAC",
            amount: "0.00",
          },
          {
            user_id: "HUB8003",
            view_user_id: "HUB8003",
            user_name: "Kalki",
            amount: "0.00",
          },
          {
            user_id: "HUB8004",
            view_user_id: "HUB8004",
            user_name: "Kaviya",
            amount: "0.00",
          },
          {
            user_id: "HUB8005",
            view_user_id: "HUB8005",
            user_name: "Dharshini",
            amount: "0.00",
          },
          {
            user_id: "HUB8006",
            view_user_id: "HUB8006",
            user_name: "Pooja",
            amount: "0.00",
          },
          {
            user_id: "HUB8007",
            view_user_id: "HUB8007",
            user_name: "Kaviya K",
            amount: "0.00",
          },
          {
            user_id: "HUB8008",
            view_user_id: "HUB8008",
            user_name: "Vinthiya",
            amount: "0.00",
          },
          {
            user_id: "HUB8009",
            view_user_id: "HUB8009",
            user_name: "Mahavishnu",
            amount: "0.00",
          },
          {
            user_id: "HUB8010",
            view_user_id: "HUB8010",
            user_name: "Sathish",
            amount: "0.00",
          },
          {
            user_id: "HUB8011",
            view_user_id: "HUB8011",
            user_name: "Sanjitha",
            amount: "0.00",
          },
          {
            user_id: "HUB8012",
            view_user_id: "HUB8012",
            user_name: "Shanthini",
            amount: "0.00",
          },
          {
            user_id: "HUB8013",
            view_user_id: "HUB8013",
            user_name: "Suruthi",
            amount: "0.00",
          },
          {
            user_id: "HUB8014",
            view_user_id: "HUB8014",
            user_name: "Dharshini",
            amount: "0.00",
          },
          {
            user_id: "HUB8015",
            view_user_id: "HUB8015",
            user_name: "Vignesh",
            amount: "0.00",
          },
          {
            user_id: "HUB8016",
            view_user_id: "HUB8016",
            user_name: "HUB SE Open",
            amount: "0.00",
          },
          {
            user_id: "HUB8017",
            view_user_id: "HUB8017",
            user_name: "Yamuna ",
            amount: "0.00",
          },
          {
            user_id: "HUB8018",
            view_user_id: "HUB8018",
            user_name: "Logeshwari",
            amount: "0.00",
          },
          {
            user_id: "HUB8019",
            view_user_id: "HUB8019",
            user_name: "HUB - SE",
            amount: "0.00",
          },
        ],
      },
    ],
  },
];

/**
 * Skeleton Loader for an individual Accounts Regional Distribution Funnel Section
 */
function AccountsRegionalSectionSkeleton({
  title,
  icon,
  badgeBg = "#f5f3ff",
  badgeColor = "#7c3aed",
  marginTop = 28,
}) {
  return (
    <>
      <div className="presales_section_header" style={{ marginTop }}>
        <h2 className="presales_section_title">
          {icon} {title}
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: badgeBg, color: badgeColor }}
        >
          Overall & Regional Divisions
        </span>
      </div>

      <div className="presales_funnel_container">
        <Row gutter={[16, 16]}>
          {[1, 2, 3, 4].map((i) => (
            <Col xs={24} sm={12} lg={6} key={i}>
              <div
                className="presales_funnel_step"
                style={{
                  height: 310,
                  padding: "14px 12px",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <div
                  className="presales_funnel_step_header"
                  style={{ flexShrink: 0 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: "70%", height: 13 }}
                  />
                  <div
                    className="presales_funnel_count_row"
                    style={{ marginTop: 6 }}
                  >
                    <Skeleton.Input active style={{ width: 60, height: 22 }} />
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: i === 1 ? 36 : 75, height: 12 }}
                    />
                  </div>
                </div>

                <div
                  className="presales_funnel_subitems"
                  style={{
                    flex: 1,
                    minHeight: 0,
                    overflow: "hidden",
                    marginTop: 8,
                    borderTop: "1px solid #eef2f6",
                  }}
                >
                  {[1, 2, 3, 4, 5].map((u) => (
                    <div
                      className="presales_funnel_subitem"
                      key={u}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                        padding: "5px 8px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          width: "100%",
                        }}
                      >
                        <span className="presales_funnel_subitem_name">
                          <Skeleton.Input
                            active
                            size="small"
                            style={{ width: 14, height: 12, marginRight: 2 }}
                          />
                          <Skeleton.Input
                            active
                            size="small"
                            style={{ width: 100, height: 12 }}
                          />
                        </span>
                        <Skeleton.Input
                          active
                          size="small"
                          style={{ width: 28, height: 12 }}
                        />
                      </div>
                      <Skeleton.Input
                        active
                        size="small"
                        style={{ width: "100%", height: 3, borderRadius: 999 }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </Col>
          ))}
        </Row>
      </div>
    </>
  );
}

/**
 * Dedicated Skeleton Loader for Accounts Report
 */
function AccountsReportSkeleton() {
  const SKELETON_SECTIONS = [
    {
      title: "Total Collection Summary & Regional Distribution",
      icon: <TbTargetArrow style={{ color: "#059669" }} size={19} />,
      badgeBg: "#ecfdf5",
      badgeColor: "#059669",
    },
    {
      title: "New Payment Collection Summary & Regional Distribution",
      icon: <LuIndianRupee style={{ color: "#0284c7" }} size={18} />,
      badgeBg: "#f0f9ff",
      badgeColor: "#0284c7",
    },
    {
      title: "Re-Payment Collection Summary & Regional Distribution",
      icon: <LuRefreshCw style={{ color: "#ea580c" }} size={18} />,
      badgeBg: "#fff7ed",
      badgeColor: "#ea580c",
    },
  ];

  return (
    <div className="presales_skeleton_wrapper">
      {/* Section 1 Skeleton: Payment Verification & Audit Status (3 Cards) */}
      <div className="presales_section_header" style={{ marginTop: 20 }}>
        <h2 className="presales_section_title">
          <HiOutlineShieldCheck style={{ color: "#7c3aed" }} size={19} />{" "}
          Payment Verification & Audit Status
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: "#f5f3ff", color: "#7c3aed" }}
        >
          Verified, Need to Verify & Rejected Collections
        </span>
      </div>

      <Row gutter={[16, 16]}>
        {[1, 2, 3].map((i) => (
          <Col xs={24} sm={12} md={8} lg={8} xl={8} key={i}>
            <div className="presales_stat_card">
              <div className="presales_card_top">
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 95, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    style={{ width: 110, height: 28, marginTop: 4 }}
                  />
                </div>
                <Skeleton.Avatar
                  active
                  size={38}
                  shape="square"
                  style={{ borderRadius: 10 }}
                />
              </div>
              <div className="presales_card_bottom">
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 85, height: 16 }}
                />
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 55, height: 12 }}
                />
              </div>
            </div>
          </Col>
        ))}
      </Row>

      {SKELETON_SECTIONS.map((sec, idx) => (
        <AccountsRegionalSectionSkeleton
          key={idx}
          title={sec.title}
          icon={sec.icon}
          badgeBg={sec.badgeBg}
          badgeColor={sec.badgeColor}
          marginTop={28}
        />
      ))}

      {/* Section 8 Skeleton: Payment Mode & Bank Breakdown (2 Panels) */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <FiLayers style={{ color: "#6366f1" }} size={17} /> Payment Mode &
          Bank Breakdown
        </h2>
        <span className="presales_section_title_badge">
          Mode & Bank Settlement Analytics
        </span>
      </div>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <div className="presales_panel_card">
            <div className="presales_panel_header">
              <div className="presales_panel_title_box">
                <Skeleton.Avatar
                  active
                  size={32}
                  shape="square"
                  style={{ borderRadius: 8 }}
                />
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 4 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 115, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 195, height: 11 }}
                  />
                </div>
              </div>
              <Skeleton.Button
                active
                size="small"
                style={{ width: 80, height: 20, borderRadius: 12 }}
              />
            </div>

            <div
              className="presales_panel_body"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 14,
                paddingTop: 6,
              }}
            >
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div
                  key={i}
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 6 }}
                    >
                      <Skeleton.Avatar active size={7} shape="circle" />
                      <Skeleton.Input
                        active
                        size="small"
                        style={{ width: 95, height: 12 }}
                      />
                    </div>
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: 70, height: 12 }}
                    />
                  </div>
                  <Skeleton.Button
                    active
                    size="small"
                    style={{ width: "100%", height: 6, borderRadius: 3 }}
                  />
                </div>
              ))}
            </div>
          </div>
        </Col>

        <Col xs={24} lg={12}>
          <div className="presales_panel_card">
            <div className="presales_panel_header">
              <div className="presales_panel_title_box">
                <Skeleton.Avatar
                  active
                  size={32}
                  shape="square"
                  style={{ borderRadius: 8 }}
                />
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 4 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 120, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 205, height: 11 }}
                  />
                </div>
              </div>
              <Skeleton.Button
                active
                size="small"
                style={{ width: 85, height: 20, borderRadius: 12 }}
              />
            </div>

            <div className="presales_panel_body">
              <div className="presales_subsource_grid">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <div key={i} className="presales_subsource_row">
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: 115, height: 13 }}
                    />
                    <Skeleton.Button
                      active
                      size="small"
                      style={{ width: 80, height: 20, borderRadius: 12 }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Col>
      </Row>
    </div>
  );
}

/**
 * Reusable Funnel Section Component for Accounts Regional Distribution
 * Matches the AdmissionReport "Admission Summary & Regional Distribution" layout.
 */
function AccountsRegionalSection({
  title,
  icon,
  badgeText,
  badgeStyle,
  cards,
  themeColor = "#0284c7",
  marginTop = 28,
  highlightUserId = "",
}) {
  return (
    <>
      <div className="presales_section_header" style={{ marginTop }}>
        <h2 className="presales_section_title">
          {icon} {title}
        </h2>
        <span className="presales_section_title_badge" style={badgeStyle}>
          {badgeText}
        </span>
      </div>

      <div className="presales_funnel_container">
        <Row gutter={[16, 16]}>
          {cards.map((card) => {
            const maxCount = card.users?.[0]?.count || 1;
            const cardColor = card.color || themeColor;
            const barFillColor =
              themeColor || cardColor || USER_PROGRESS_BAR_COLOR;
            const hasSaleVolumeMeta = card.customerCount !== undefined;

            return (
              <Col xs={24} sm={12} lg={6} key={card.id}>
                <div
                  className="presales_funnel_step"
                  style={{
                    height: hasSaleVolumeMeta ? 335 : 310,
                    minHeight: hasSaleVolumeMeta ? 335 : 310,
                    padding: "14px 12px",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div
                    className="presales_funnel_step_header"
                    style={{ flexShrink: 0 }}
                  >
                    <p
                      className="presales_funnel_step_label"
                      title={card.title}
                    >
                      {card.title}
                    </p>
                    <div className="presales_funnel_count_row">
                      <span className="presales_funnel_step_count">
                        {card.totalFormatted !== undefined
                          ? card.totalFormatted
                          : card.totalAmount > 0
                            ? `₹${Math.round(Number(card.totalAmount)).toLocaleString("en-IN")}`
                            : "0"}
                      </span>
                      {card.id.startsWith("overall") ||
                      card.rateLabel === "REGION TOTAL" ? (
                        <span
                          style={{
                            fontSize: "10px",
                            fontWeight: 600,
                            color: "#64748b",
                            textTransform: "uppercase",
                            letterSpacing: "0.3px",
                          }}
                        >
                          {card.rateLabel === "REGION TOTAL"
                            ? "REGION TOTAL"
                            : "TOTAL"}
                        </span>
                      ) : (
                        <span
                          className="presales_funnel_step_rate"
                          style={{
                            color: themeColor || cardColor,
                            fontWeight: 700,
                            fontSize: "10.5px",
                          }}
                        >
                          {card.rateLabel}
                        </span>
                      )}
                    </div>

                    {/* Sale Volume Average & Admission Count Row */}
                    {hasSaleVolumeMeta && (
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          marginTop: 6,
                          paddingTop: 5,
                          borderTop: "1px dashed #e2e8f0",
                        }}
                      >
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            background: "#f5f3ff",
                            color: "#4f46e5",
                            fontWeight: 600,
                            fontSize: "10.5px",
                            padding: "2px 7px",
                            borderRadius: "12px",
                            border: "1px solid #ede9fe",
                          }}
                          title={`Average per admission: ₹${Math.round(Number(card.avgAmount || 0)).toLocaleString("en-IN")}`}
                        >
                          <HiOutlineSparkles
                            size={11}
                            style={{ color: "#7c3aed" }}
                          />
                          <span>
                            Avg: ₹
                            {Math.round(
                              Number(card.avgAmount || 0),
                            ).toLocaleString("en-IN")}
                          </span>
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "#64748b",
                          }}
                          title={`Total Admission Count: ${card.customerCount}`}
                        >
                          {Number(card.customerCount || 0).toLocaleString(
                            "en-IN",
                          )}{" "}
                          admissions
                        </span>
                      </div>
                    )}
                  </div>

                  <div
                    className="presales_funnel_subitems admission_subitems_scroll"
                    style={{
                      flex: 1,
                      minHeight: 0,
                      overflowY: "auto",
                      paddingRight: 4,
                      marginTop: 8,
                      borderTop: "1px solid #eef2f6",
                    }}
                  >
                    {!card.users || card.users.length === 0 ? (
                      <div
                        style={{
                          textAlign: "center",
                          padding: "24px 8px",
                          fontSize: "11px",
                          color: "#94a3b8",
                        }}
                      >
                        No user records
                      </div>
                    ) : (
                      card.users.map((user, idx) => {
                        const percentOfMax = Math.min(
                          100,
                          maxCount > 0
                            ? Math.round((user.count / maxCount) * 100)
                            : 0,
                        );

                        const isHighlightedUser = Boolean(
                          highlightUserId &&
                          (String(user.viewUserId || "").toUpperCase() ===
                            highlightUserId ||
                            String(user.id || "").toUpperCase() ===
                              highlightUserId ||
                            String(user.name || "")
                              .toUpperCase()
                              .startsWith(`${highlightUserId} -`)),
                        );

                        return (
                          <div
                            key={user.id || idx}
                            className="presales_funnel_subitem"
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 4,
                              padding: "5px 8px",
                              ...(isHighlightedUser
                                ? {
                                    background: "#f5f3ff",
                                    border: "1px solid #ddd6fe",
                                    borderRadius: 6,
                                    marginBottom: 2,
                                  }
                                : {}),
                            }}
                            title={`${user.name}: ${
                              user.count > 0
                                ? `₹${Math.round(Number(user.count)).toLocaleString("en-IN")}`
                                : "0"
                            }`}
                          >
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                width: "100%",
                              }}
                            >
                              <span className="presales_funnel_subitem_name">
                                <span
                                  className="presales_subitem_sno"
                                  style={{
                                    fontSize: "11px",
                                    fontWeight: 700,
                                    color: isHighlightedUser
                                      ? "#4f46e5"
                                      : "#64748b",
                                    minWidth: 10,
                                    flexShrink: 0,
                                    lineHeight: "14px",
                                  }}
                                >
                                  {idx + 1}.
                                </span>
                                <span
                                  className="presales_subitem_text"
                                  style={
                                    isHighlightedUser
                                      ? { fontWeight: 700, color: "#312e81" }
                                      : undefined
                                  }
                                >
                                  {user.name}
                                </span>
                                {isHighlightedUser && (
                                  <span
                                    style={{
                                      marginLeft: 5,
                                      padding: "1px 5px",
                                      fontSize: "9.5px",
                                      fontWeight: 700,
                                      borderRadius: 999,
                                      background: "#ede9fe",
                                      color: "#5b21b6",
                                      flexShrink: 0,
                                    }}
                                  >
                                    You
                                  </span>
                                )}
                              </span>
                              <span className="presales_funnel_subitem_count">
                                {user.count > 0
                                  ? `₹${Math.round(Number(user.count)).toLocaleString("en-IN")}`
                                  : "0"}
                              </span>
                            </div>

                            {/* Progress Bar Track & Fill */}
                            <div
                              style={{
                                height: 3,
                                background: "#f1f5f9",
                                borderRadius: 999,
                                overflow: "hidden",
                                width: "100%",
                              }}
                            >
                              <div
                                style={{
                                  height: "100%",
                                  width: `${percentOfMax}%`,
                                  background: barFillColor,
                                  borderRadius: 999,
                                  transition: "width 0.3s ease",
                                }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </Col>
            );
          })}
        </Row>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Dedicated High-Resolution Multi-Page PDF Export Template
// Strictly isolated from on-screen UI: rendered off-screen for html2canvas
// Matches AccountsDetailsReport PDF design: 800x1130 A4 pages & clean tables
// ---------------------------------------------------------------------------
function AccountsPdfExportTemplate({
  reportData,
  verificationReportData = null,
  accountsAnalytics,
  selectedDates,
  convenienceFeesType,
  selectedRegionId,
  selectedBranchId,
  regionOptions = [],
  filterBranchOptions = [],
  ACCOUNTS_SECTIONS_CONFIG = [],
  buildRegionalCardsData,
}) {
  const formatPdfINR = (val) => {
    const num = Math.round(Number(val) || 0);
    return `₹${num.toLocaleString("en-IN")}`;
  };

  const formatPdfCount = (val) => {
    const num = Math.round(Number(val) || 0);
    return num.toLocaleString("en-IN");
  };

  const splitUserLabel = (rawName, rawId) => {
    const text = String(rawName || "").trim();
    const sepIdx = text.indexOf(" - ");
    if (sepIdx > 0) {
      return {
        code: text.slice(0, sepIdx).trim(),
        name: text.slice(sepIdx + 3).trim(),
      };
    }
    return {
      code: rawId && String(rawId) !== text ? String(rawId) : "-",
      name: text || "-",
    };
  };

  const dateStartStr = selectedDates?.[0]
    ? moment(selectedDates[0]).format("DD MMM YYYY")
    : "";
  const dateEndStr = selectedDates?.[1]
    ? moment(selectedDates[1]).format("DD MMM YYYY")
    : "";
  const dateRangeDisplay =
    dateStartStr && dateEndStr
      ? `${dateStartStr} - ${dateEndStr}`
      : "Current Period";

  const stripDivNum = (title) =>
    String(title || "")
      .replace(/^\s*\d+\.\s*/, "")
      .trim();

  const isSelectedRegHub =
    selectedRegionId == 3 || String(selectedRegionId).toLowerCase() === "hub";
  const isBranchMode = Boolean(selectedRegionId && !isSelectedRegHub);

  const normalizeFilterId = (val) => {
    if (val === null || val === undefined) return "";
    const trimmed = String(val).trim();
    return trimmed && trimmed.toLowerCase() !== "all" ? trimmed : "";
  };
  const activeRegionVal = normalizeFilterId(selectedRegionId);
  const activeBranchVal = normalizeFilterId(selectedBranchId);

  const reportRegionTree =
    reportData?.sale_volume_new?.user_customer_counts ||
    reportData?.total_collection_new?.user_customer_counts ||
    reportData?.collection_new?.user_customer_counts ||
    reportData?.accounts_region_reports ||
    [];

  const matchedRegionObj = activeRegionVal
    ? (regionOptions || []).find(
        (r) =>
          String(r?.id ?? r?.region_id ?? r?.value ?? "").trim() ===
            activeRegionVal ||
          String(r?.name ?? r?.region_name ?? r?.label ?? r?.region ?? "")
            .toLowerCase()
            .trim() === activeRegionVal.toLowerCase(),
      )
    : null;
  const fallbackRegionObj =
    activeRegionVal && !matchedRegionObj
      ? reportRegionTree.find(
          (r) =>
            String(r?.region_id ?? r?.id ?? "").trim() === activeRegionVal ||
            String(r?.region ?? r?.region_name ?? "")
              .toLowerCase()
              .trim() === activeRegionVal.toLowerCase(),
        )
      : null;
  const pdfRegionLabel = activeRegionVal
    ? matchedRegionObj?.name ||
      matchedRegionObj?.region_name ||
      matchedRegionObj?.label ||
      matchedRegionObj?.region ||
      fallbackRegionObj?.region ||
      fallbackRegionObj?.region_name ||
      "All"
    : "All";

  const allReportBranches = reportRegionTree.flatMap((r) => r?.branches || []);
  const matchedBranchObj = activeBranchVal
    ? (filterBranchOptions || []).find(
        (b) =>
          String(b?.id ?? b?.branch_id ?? b?.value ?? "").trim() ===
            activeBranchVal ||
          String(b?.name ?? b?.branch_name ?? b?.label ?? "")
            .toLowerCase()
            .trim() === activeBranchVal.toLowerCase(),
      )
    : null;
  const fallbackBranchObj =
    activeBranchVal && !matchedBranchObj
      ? allReportBranches.find(
          (b) =>
            String(b?.branch_id ?? b?.id ?? "").trim() === activeBranchVal ||
            String(b?.branch_name ?? b?.name ?? "")
              .toLowerCase()
              .trim() === activeBranchVal.toLowerCase(),
        )
      : null;
  const pdfBranchLabel = activeBranchVal
    ? matchedBranchObj?.name ||
      matchedBranchObj?.branch_name ||
      matchedBranchObj?.label ||
      fallbackBranchObj?.branch_name ||
      fallbackBranchObj?.name ||
      "All"
    : "All";

  const selectedRegionName = pdfRegionLabel !== "All" ? pdfRegionLabel : "";
  const selectedBranchName = pdfBranchLabel !== "All" ? pdfBranchLabel : "";

  const formatDivisionHeading = (rawTitle, cardId = "") => {
    const clean = stripDivNum(rawTitle);
    const isBranchCard = String(cardId || "").startsWith("branch-");
    if (isBranchCard && selectedRegionName) {
      return `${selectedRegionName.toUpperCase()} — ${clean}`;
    }
    return clean;
  };

  const getPdfMetricColor = (metricKey, fallbackColor) => {
    if (metricKey === "collection") return "#c026d3";
    if (metricKey === "total_collection") return "#059669";
    return fallbackColor;
  };

  // Build data for all 6 metric sections using existing screen builders
  const sectionsData = ACCOUNTS_SECTIONS_CONFIG.map((sec) => {
    const sectionTitle =
      selectedBranchName && selectedRegionName && !isSelectedRegHub
        ? `${sec.title} Summary — ${selectedRegionName} | ${selectedBranchName}`
        : selectedRegionName
          ? isSelectedRegHub
            ? `${sec.title} Summary — ${selectedRegionName}`
            : `Branch-Wise ${sec.title} Summary — ${selectedRegionName}`
          : `${sec.title} Summary & Regional Distribution`;
    const pdfThemeColor = getPdfMetricColor(sec.metricKey, sec.themeColor);
    const cards = buildRegionalCardsData(
      sec.metricKey,
      sec.totalAmount,
      pdfThemeColor,
      sec.newKey,
    );
    return {
      ...sec,
      pdfThemeColor,
      sectionTitle,
      cards,
    };
  });

  // ---------------------------------------------------------------------------
  // Build Master Consolidated Counsellor Matrix across all 6 metrics
  // ---------------------------------------------------------------------------
  const getRegionName = (name, id) => {
    const code = String(id || name || "").toUpperCase();
    if (code.includes("HUB")) return "Hub";
    if (code.includes("CHN")) return "Chennai";
    if (code.includes("BNG")) return "Bangalore";
    return "Branch";
  };

  const userBranchMap = {};
  (sectionsData[0]?.cards || []).forEach((c) => {
    if (String(c.id || "").startsWith("branch-")) {
      const bName = stripDivNum(c.title);
      (c.users || []).forEach((u) => {
        const key = u.id || u.name;
        if (key && !userBranchMap[key]) {
          userBranchMap[key] = bName;
        }
      });
    }
  });
  const hasBranchBreakdown = Object.keys(userBranchMap).length > 0;

  const masterUsersMap = {};
  sectionsData.forEach((sec) => {
    const mKey = sec.metricKey;
    const cards = sec.cards || [];
    const branchCards = cards.filter((c) =>
      String(c.id || "").startsWith("branch-"),
    );
    const regionCards = cards.filter((c) =>
      String(c.id || "").startsWith("region-"),
    );
    const sourceCards =
      branchCards.length > 0
        ? branchCards
        : regionCards.length > 0
          ? regionCards
          : [cards.find((c) => c.id?.startsWith("overall")) || cards[0]].filter(
              Boolean,
            );

    sourceCards.forEach((srcCard) => {
      (srcCard?.users || []).forEach((u) => {
        const key = u.id || u.name;
        if (!masterUsersMap[key]) {
          const parsed = splitUserLabel(u.name, u.id);
          masterUsersMap[key] = {
            id: key,
            view_user_id: parsed.code,
            user_name: parsed.name,
            rawName: u.name,
            regionName: userBranchMap[key] || getRegionName(u.name, u.id),
            sale_volume: 0,
            customer_count: 0,
            collection: 0,
            pending_payment: 0,
            new_payment: 0,
            re_payment: 0,
            total_collection: 0,
          };
        }
        masterUsersMap[key][mKey] += Math.round(Number(u.count || 0));
        if (mKey === "sale_volume") {
          masterUsersMap[key].customer_count += Number(u.customer_count || 0);
        }
      });
    });
  });

  const masterUsersList = Object.values(masterUsersMap).sort(
    (a, b) =>
      (b.total_collection || b.sale_volume || 0) -
      (a.total_collection || a.sale_volume || 0),
  );

  const totalSaleVolume = masterUsersList.reduce(
    (sum, u) => sum + (u.sale_volume || 0),
    0,
  );
  const totalAdmissions = masterUsersList.reduce(
    (sum, u) => sum + (u.customer_count || 0),
    0,
  );
  const totalCollection = masterUsersList.reduce(
    (sum, u) => sum + (u.collection || 0),
    0,
  );
  const totalPending = masterUsersList.reduce(
    (sum, u) => sum + (u.pending_payment || 0),
    0,
  );
  const totalNewPayment = masterUsersList.reduce(
    (sum, u) => sum + (u.new_payment || 0),
    0,
  );
  const totalRePayment = masterUsersList.reduce(
    (sum, u) => sum + (u.re_payment || 0),
    0,
  );
  const totalCollectionSum = masterUsersList.reduce(
    (sum, u) => sum + (u.total_collection || 0),
    0,
  );

  // Build division-level consolidated cross-metric overview from sectionsData
  const findSecById = (id) =>
    sectionsData.find((s) => s.id === id || s.metricKey === id);
  const divisionOverviewRows = [];
  const baseCards =
    findSecById("sale_volume")?.cards || sectionsData[0]?.cards || [];
  baseCards.forEach((baseCard, cIdx) => {
    const getMetricVal = (secId) => {
      const targetCards = findSecById(secId)?.cards || [];
      const found =
        targetCards.find((c) => c.id === baseCard.id) || targetCards[cIdx];
      return Math.round(Number(found?.totalAmount || 0));
    };
    divisionOverviewRows.push({
      key: baseCard.id || `div-${cIdx}`,
      title: stripDivNum(baseCard.title),
      isOverall:
        baseCard.id?.startsWith("overall") ||
        (baseCard.id?.startsWith("region-") &&
          baseCards.some((c) => c.id?.startsWith("branch-"))),
      customers: baseCard.customerCount || 0,
      total_collection: getMetricVal("total_collection"),
      new_payment: getMetricVal("new_payment"),
      re_payment: getMetricVal("re_payment"),
      sale_volume: getMetricVal("sale_volume"),
      collection: getMetricVal("collection"),
      pending_payment: getMetricVal("pending_payment"),
    });
  });

  const PAGE_STYLE = {
    width: 800,
    height: 1130,
    padding: "32px 36px",
    background: "#ffffff",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    fontFamily:
      "'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    color: "#0f172a",
  };

  const renderPageHeader = (
    title,
    subtitle = null,
    accentColor = "#4f46e5",
  ) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottom: `2px solid ${accentColor}`,
        paddingBottom: 7,
        marginBottom: 12,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <img
          src="/crm.png"
          alt="ACTE CRM"
          style={{
            width: 28,
            height: 28,
            objectFit: "contain",
            flexShrink: 0,
          }}
        />
        <div>
          <div
            style={{
              fontSize: 8.5,
              fontWeight: 800,
              color: "#1e3a8a",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              marginBottom: 1,
            }}
          >
            ACTE CRM Report
          </div>
          <h2
            style={{
              margin: 0,
              fontSize: 15,
              fontWeight: 800,
              color: accentColor === "#0f172a" ? "#0f172a" : "#1e1b4b",
            }}
          >
            {title}
          </h2>
          {subtitle && (
            <div style={{ fontSize: 9.5, color: "#64748b", marginTop: 1 }}>
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          textAlign: "right",
          fontSize: 9.5,
          color: "#475569",
          lineHeight: 1.4,
        }}
      >
        <div style={{ fontWeight: 700, color: "#4f46e5" }}>
          {dateRangeDisplay}
        </div>
        <div style={{ marginTop: "2px" }}>
          Conv. Fees: {convenienceFeesType}
        </div>
        <div style={{ fontSize: 10, color: "#64748b", marginTop: "2px" }}>
          Region: {pdfRegionLabel} &bull; Branch: {pdfBranchLabel}
        </div>
      </div>
    </div>
  );

  const renderPageFooter = (pageNum, totalPages) => (
    <div
      style={{
        borderTop: "1px solid #e2e8f0",
        paddingTop: 6,
        fontSize: 9,
        color: "#94a3b8",
        display: "flex",
        justifyContent: "space-between",
      }}
    >
      <span>ACTE CRM Accounts Summary Report</span>
      <span>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );

  // Collect every page in order so page numbering (Page X of Y) is exact
  const pagesList = [];

  // ---------------------------------------------------------------------------
  // PAGE 1: Executive Overview (4 KPI Cards + 6-Metric Summary + Regional Totals)
  // ---------------------------------------------------------------------------
  pagesList.push(
    <div key="pdf-overview" className="accounts_pdf_page" style={PAGE_STYLE}>
      <div>
        {/* Main Header (exact Page 1 style of AccountsDetailsReport) */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "2px solid #4f46e5",
            paddingBottom: 9,
            marginBottom: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <img
              src="/crm.png"
              alt="ACTE CRM"
              style={{
                width: 36,
                height: 36,
                objectFit: "contain",
                flexShrink: 0,
              }}
            />
            <div>
              <div
                style={{
                  fontSize: 9,
                  fontWeight: 800,
                  color: "#1e3a8a",
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                  marginBottom: 1,
                }}
              >
                ACTE CRM Report
              </div>
              <h2
                style={{
                  margin: 0,
                  fontSize: 17,
                  fontWeight: 800,
                  color: "#1e1b4b",
                }}
              >
                ACCOUNTS SUMMARY REPORT
              </h2>
              <div style={{ fontSize: 10.5, color: "#64748b", marginTop: 1 }}>
                Executive Financial Performance & Regional Summary
              </div>
            </div>
          </div>
          <div
            style={{
              textAlign: "right",
              fontSize: 10.5,
              color: "#475569",
              lineHeight: 1.4,
            }}
          >
            <div style={{ fontWeight: 700, color: "#4f46e5" }}>
              {dateRangeDisplay}
            </div>
            <div style={{ marginTop: "2px" }}>
              Conv. Fees: {convenienceFeesType}
            </div>
            <div style={{ fontSize: 10, color: "#64748b", marginTop: "2px" }}>
              Region: {pdfRegionLabel} &bull; Branch: {pdfBranchLabel}
            </div>
          </div>
        </div>

        {/* 6 KPI Cards (exact match to AccountsDetailsReport Page 1) */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(6, 1fr)",
            gap: 6,
            marginBottom: 13,
          }}
        >
          {[
            {
              label: "TOTAL COLLECTION",
              val: formatPdfINR(findSecById("total_collection")?.totalAmount),
              color: "#059669",
              bg: "#ecfdf5",
            },
            {
              label: "NEW PAYMENT",
              val: formatPdfINR(findSecById("new_payment")?.totalAmount),
              color: "#0284c7",
              bg: "#e0f2fe",
            },
            {
              label: "RE-PAYMENT",
              val: formatPdfINR(findSecById("re_payment")?.totalAmount),
              color: "#ea580c",
              bg: "#fff7ed",
            },
            {
              label: "SALE VOLUME",
              val: formatPdfINR(findSecById("sale_volume")?.totalAmount),
              color: "#4f46e5",
              bg: "#f5f3ff",
            },
            {
              label: "COLLECTION",
              val: formatPdfINR(findSecById("collection")?.totalAmount),
              color: "#c026d3",
              bg: "#fdf4ff",
            },
            {
              label: "PENDING PAYMENT",
              val: formatPdfINR(findSecById("pending_payment")?.totalAmount),
              color: "#dc2626",
              bg: "#fef2f2",
            },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                background: k.bg,
                padding: "7px 8px",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  fontSize: 7.5,
                  fontWeight: 700,
                  color: "#475569",
                  whiteSpace: "nowrap",
                }}
              >
                {k.label}
              </div>
              <div
                style={{
                  fontSize: 11.5,
                  fontWeight: 800,
                  color: k.color,
                  marginTop: 2,
                  whiteSpace: "nowrap",
                }}
              >
                {k.val}
              </div>
            </div>
          ))}
        </div>

        {/* Table 1: All 6 Report Metrics Overview */}
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          Financial Metrics Overview
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
            tableLayout: "fixed",
            marginBottom: 14,
          }}
        >
          <thead>
            <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "26%" }}
              >
                Metric Section
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Overall Total
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "22%",
                }}
              >
                Rate / Benchmark
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "22%" }}
              >
                Top Performer
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "14%" }}
              >
                Top Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {sectionsData.map((sec, idx) => {
              const overall =
                sec.cards?.find((c) => c.id.startsWith("overall")) ||
                sec.cards?.[0];
              const topUser = overall?.users?.[0];
              return (
                <tr
                  key={sec.id}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <td style={{ padding: "5px 6px", fontWeight: 700 }}>
                    {sec.title}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      color: sec.pdfThemeColor,
                      fontWeight: 700,
                    }}
                  >
                    {formatPdfINR(overall?.totalAmount ?? sec.totalAmount)}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "center",
                      color: "#475569",
                    }}
                  >
                    {overall?.rateLabel || "-"}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      color: "#1e293b",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {topUser?.name || "-"}
                  </td>
                  <td
                    style={{
                      padding: "5px 6px",
                      textAlign: "right",
                      fontWeight: 600,
                    }}
                  >
                    {topUser ? formatPdfINR(topUser.count) : "-"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Table 2: Division-Wise Cross-Metric Summary */}
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          {isBranchMode
            ? `Branch Totals Across Metrics — ${selectedRegionName}${selectedBranchName ? ` (${selectedBranchName})` : ""}`
            : "Region Totals Across Metrics"}
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr style={{ background: "#4338ca", color: "#ffffff" }}>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "18%" }}
              >
                {isBranchMode ? "Region / Branch" : "Region Name"}
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "13%" }}
              >
                Total Coll.
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "12%" }}
              >
                New Pay
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "12%" }}
              >
                Re-Pay
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "13%" }}
              >
                Sale Vol.
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "center", width: "7%" }}
              >
                Adm.
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "13%" }}
              >
                Collection
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "12%" }}
              >
                Pending
              </th>
            </tr>
          </thead>
          <tbody>
            {divisionOverviewRows.map((row, idx) => (
              <tr
                key={row.key}
                style={{
                  background: row.isOverall
                    ? "#f5f3ff"
                    : idx % 2 === 0
                      ? "#ffffff"
                      : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                  fontWeight: row.isOverall ? 700 : 400,
                }}
              >
                <td
                  style={{
                    padding: "5px 6px",
                    fontWeight: 700,
                    color: row.isOverall ? "#4338ca" : "#0f172a",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {row.title}
                </td>
                <td
                  style={{
                    padding: "5px 6px",
                    textAlign: "right",
                    color: "#059669",
                    fontWeight: 700,
                  }}
                >
                  {formatPdfINR(row.total_collection)}
                </td>
                <td style={{ padding: "5px 6px", textAlign: "right" }}>
                  {formatPdfINR(row.new_payment)}
                </td>
                <td style={{ padding: "5px 6px", textAlign: "right" }}>
                  {formatPdfINR(row.re_payment)}
                </td>
                <td
                  style={{
                    padding: "5px 6px",
                    textAlign: "right",
                    color: "#4f46e5",
                    fontWeight: 700,
                  }}
                >
                  {formatPdfINR(row.sale_volume)}
                </td>
                <td style={{ padding: "5px 6px", textAlign: "center" }}>
                  {formatPdfCount(row.customers)}
                </td>
                <td
                  style={{
                    padding: "5px 6px",
                    textAlign: "right",
                    color: "#c026d3",
                  }}
                >
                  {formatPdfINR(row.collection)}
                </td>
                <td
                  style={{
                    padding: "5px 6px",
                    textAlign: "right",
                    color: "#dc2626",
                  }}
                >
                  {formatPdfINR(row.pending_payment)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>,
  );

  // ---------------------------------------------------------------------------
  // SECTION 1: Payment Verification & Audit Status (Dedicated Separate Page)
  // ---------------------------------------------------------------------------
  const activeVerificationSource = verificationReportData || reportData;
  const verifiedAmt = Math.round(
    Number(activeVerificationSource.verified || 0),
  );
  const needVerifyAmt = Math.round(
    Number(activeVerificationSource.need_to_verify || 0),
  );
  const rejectedAmt = Math.round(
    Number(activeVerificationSource.rejected || 0),
  );
  const totalVerificationPool = verifiedAmt + needVerifyAmt + rejectedAmt;
  const totalVerificationDailyAvg =
    Math.round(Number(accountsAnalytics.verifiedDailyAvg || 0)) +
    Math.round(Number(accountsAnalytics.needToVerifyDailyAvg || 0)) +
    Math.round(Number(accountsAnalytics.rejectedDailyAvg || 0));

  const verificationRows = [
    {
      key: "verified",
      category: "Verified Payments",
      amount: verifiedAmt,
      pct: `${accountsAnalytics.verifiedPercent || "0.0"}%`,
      dailyAvg: accountsAnalytics.verifiedDailyAvg || 0,
      status: "Approved & Reconciled",
      color: "#059669",
    },
    {
      key: "need_to_verify",
      category: "Need to Verify",
      amount: needVerifyAmt,
      pct: `${accountsAnalytics.needToVerifyPercent || "0.0"}%`,
      dailyAvg: accountsAnalytics.needToVerifyDailyAvg || 0,
      status: "Awaiting Review",
      color: "#7c3aed",
    },
    {
      key: "rejected",
      category: "Rejected Payments",
      amount: rejectedAmt,
      pct: `${accountsAnalytics.rejectedPercent || "0.0"}%`,
      dailyAvg: accountsAnalytics.rejectedDailyAvg || 0,
      status: "Declined / Action Required",
      color: "#dc2626",
    },
  ];

  pagesList.push(
    <div
      key="pdf-verification"
      className="accounts_pdf_page"
      style={PAGE_STYLE}
    >
      <div>
        {renderPageHeader(
          "1. PAYMENT VERIFICATION & AUDIT STATUS",
          "Verified, Need to Verify & Rejected Collections Reconciliation",
          "#4f46e5",
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 8,
            marginBottom: 16,
          }}
        >
          {[
            {
              label: "VERIFIED PAYMENTS",
              val: formatPdfINR(verifiedAmt),
              sub: `${accountsAnalytics.verifiedPercent || "0.0"}% Verified`,
              color: "#059669",
              bg: "#ecfdf5",
            },
            {
              label: "NEED TO VERIFY",
              val: formatPdfINR(needVerifyAmt),
              sub: `${accountsAnalytics.needToVerifyPercent || "0.0"}% Awaiting Review`,
              color: "#7c3aed",
              bg: "#f5f3ff",
            },
            {
              label: "REJECTED PAYMENTS",
              val: formatPdfINR(rejectedAmt),
              sub: `${accountsAnalytics.rejectedPercent || "0.0"}% Declined`,
              color: "#dc2626",
              bg: "#fef2f2",
            },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                background: k.bg,
                padding: "8px 10px",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
              }}
            >
              <div style={{ fontSize: 8.5, fontWeight: 700, color: "#475569" }}>
                {k.label}
              </div>
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 800,
                  color: k.color,
                  marginTop: 2,
                }}
              >
                {k.val}
              </div>
              <div style={{ fontSize: 8.5, color: "#64748b", marginTop: 2 }}>
                {k.sub}
              </div>
            </div>
          ))}
        </div>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9.5,
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
              <th
                style={{ padding: "7px 8px", textAlign: "left", width: "26%" }}
              >
                Verification Category
              </th>
              <th
                style={{ padding: "7px 8px", textAlign: "right", width: "18%" }}
              >
                Total Amount
              </th>
              <th
                style={{
                  padding: "7px 8px",
                  textAlign: "center",
                  width: "14%",
                }}
              >
                Pool Share
              </th>
              <th
                style={{ padding: "7px 8px", textAlign: "right", width: "18%" }}
              >
                Daily Avg / Day
              </th>
              <th
                style={{ padding: "7px 8px", textAlign: "left", width: "24%" }}
              >
                Audit Status
              </th>
            </tr>
          </thead>
          <tbody>
            {verificationRows.map((row, idx) => (
              <tr
                key={row.key}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "7px 8px", fontWeight: 700 }}>
                  {row.category}
                </td>
                <td
                  style={{
                    padding: "7px 8px",
                    textAlign: "right",
                    color: row.color,
                    fontWeight: 700,
                  }}
                >
                  {formatPdfINR(row.amount)}
                </td>
                <td
                  style={{
                    padding: "7px 8px",
                    textAlign: "center",
                    fontWeight: 600,
                    color: "#475569",
                  }}
                >
                  {row.pct}
                </td>
                <td style={{ padding: "7px 8px", textAlign: "right" }}>
                  {formatPdfINR(row.dailyAvg)}
                </td>
                <td style={{ padding: "7px 8px", color: "#475569" }}>
                  {row.status}
                </td>
              </tr>
            ))}
            <tr
              style={{
                background: "#f5f3ff",
                borderTop: "2px solid #4f46e5",
                fontWeight: 800,
              }}
            >
              <td style={{ padding: "7px 8px", color: "#1e1b4b" }}>
                TOTAL VERIFICATION POOL
              </td>
              <td
                style={{
                  padding: "7px 8px",
                  textAlign: "right",
                  color: "#4f46e5",
                }}
              >
                {formatPdfINR(totalVerificationPool)}
              </td>
              <td
                style={{
                  padding: "7px 8px",
                  textAlign: "center",
                  color: "#1e1b4b",
                }}
              >
                100.0%
              </td>
              <td
                style={{
                  padding: "7px 8px",
                  textAlign: "right",
                  color: "#1e1b4b",
                }}
              >
                {formatPdfINR(totalVerificationDailyAvg)}
              </td>
              <td style={{ padding: "7px 8px", color: "#475569" }}>
                Verified + Pending Review + Rejected
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>,
  );

  // ---------------------------------------------------------------------------
  // SECTIONS 2–7: Each Report Section on Separate PDF Page(s)
  // Separate Table per Region (or per Branch when Region is filtered) + Grand Total
  // ---------------------------------------------------------------------------
  sectionsData.forEach((sec, secIdx) => {
    const cards = sec.cards || [];
    const isSecSaleVolume = sec.metricKey === "sale_volume";

    const branchCards = cards.filter((c) =>
      String(c.id || "").startsWith("branch-"),
    );
    const regionCards = cards.filter((c) =>
      String(c.id || "").startsWith("region-"),
    );
    const tableCards = branchCards.length > 0 ? branchCards : regionCards;

    // Bin-pack separate Region/Branch tables onto pages of 955px max content height
    const MAX_PAGE_CONTENT_H = 955;
    const ROW_H = 22;
    const TABLE_OVERHEAD = 86; // title + thead + grand total row + bottom spacing
    const summaryTableH = 66 + cards.length * 25;

    const sectionPages = [{ showSummary: true, blocks: [] }];
    let currentPage = sectionPages[0];
    let usedH = summaryTableH;

    const pushNewSectionPage = () => {
      const next = { showSummary: false, blocks: [] };
      sectionPages.push(next);
      currentPage = next;
      usedH = 0;
    };

    tableCards.forEach((divCard, divIdx) => {
      const cleanDivName = stripDivNum(divCard.title);
      const tableHeading = formatDivisionHeading(divCard.title, divCard.id);
      const divTotal = Math.round(Number(divCard.totalAmount || 0));
      const divUsers = divCard.users || [];
      const divAdmCount = Number(
        divCard.customerCount ??
          divUsers.reduce((sum, u) => sum + (Number(u.customer_count) || 0), 0),
      );

      if (divUsers.length === 0) {
        const emptyH = 112;
        if (usedH > 0 && usedH + emptyH > MAX_PAGE_CONTENT_H) {
          pushNewSectionPage();
        }
        currentPage.blocks.push({
          key: `${sec.id}-${divCard.id || divIdx}-empty`,
          heading: tableHeading,
          cleanDivName,
          divTotal,
          divAdmCount,
          rows: [],
          totalRowsCount: 0,
          startRank: 1,
          showGrandTotal: true,
        });
        usedH += emptyH;
        return;
      }

      const fullTableH = TABLE_OVERHEAD + divUsers.length * ROW_H;

      // Keep a Region/Branch table together on one page whenever it fits in a page
      if (usedH > 0 && usedH + fullTableH > MAX_PAGE_CONTENT_H) {
        if (fullTableH <= MAX_PAGE_CONTENT_H) {
          pushNewSectionPage();
        }
      }

      // Chunk if even on a fresh page (or remaining space) rows must paginate
      let cursor = 0;
      let chunkIdx = 0;
      while (cursor < divUsers.length) {
        const remainingH = MAX_PAGE_CONTENT_H - usedH;
        const maxRowsHere = Math.floor((remainingH - TABLE_OVERHEAD) / ROW_H);
        if (maxRowsHere < 6 && usedH > 0) {
          pushNewSectionPage();
          continue;
        }
        const safeCap = Math.max(6, maxRowsHere);
        const slice = divUsers.slice(cursor, cursor + safeCap);
        const isLastSlice = cursor + slice.length >= divUsers.length;
        const hasMultipleParts = chunkIdx > 0 || !isLastSlice;

        currentPage.blocks.push({
          key: `${sec.id}-${divCard.id || divIdx}-c${chunkIdx}`,
          heading: hasMultipleParts
            ? `${tableHeading} (Part ${chunkIdx + 1})`
            : tableHeading,
          cleanDivName,
          divTotal,
          divAdmCount,
          rows: slice,
          totalRowsCount: divUsers.length,
          startRank: cursor + 1,
          showGrandTotal: isLastSlice,
        });

        usedH +=
          (isLastSlice ? TABLE_OVERHEAD : TABLE_OVERHEAD - 26) +
          slice.length * ROW_H;
        cursor += slice.length;
        chunkIdx += 1;

        if (!isLastSlice) {
          pushNewSectionPage();
        }
      }
    });

    sectionPages.forEach((secPage, secPageIdx) => {
      const pageSuffix =
        sectionPages.length > 1
          ? ` (${secPageIdx + 1}/${sectionPages.length})`
          : "";

      pagesList.push(
        <div
          key={`pdf-sec-${sec.id}-p${secPageIdx}`}
          className="accounts_pdf_page"
          style={PAGE_STYLE}
        >
          <div>
            {renderPageHeader(
              `${secIdx + 2}. ${sec.sectionTitle.toUpperCase()}${pageSuffix}`,
              secPageIdx === 0
                ? `${branchCards.length > 0 ? "Branch" : "Region"} Totals & User-Level ${sec.title} Breakdown`
                : `${sec.sectionTitle} — Continued`,
              "#4f46e5",
            )}

            {/* Summary Table on First Page of Section */}
            {secPage.showSummary && (
              <>
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    color: "#1e1b4b",
                    marginBottom: 6,
                  }}
                >
                  {branchCards.length > 0
                    ? `Branch Summary — ${selectedRegionName || "Region"}`
                    : "Regional Distribution Summary"}
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 9.5,
                    tableLayout: "fixed",
                    marginBottom: 16,
                  }}
                >
                  <thead>
                    <tr style={{ background: "#4338ca", color: "#ffffff" }}>
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "left",
                          width: isSecSaleVolume ? "22%" : "28%",
                        }}
                      >
                        {branchCards.length > 0
                          ? "Region / Branch"
                          : "Region Name"}
                      </th>
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "right",
                          width: isSecSaleVolume ? "15%" : "18%",
                        }}
                      >
                        Total Amount
                      </th>
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "center",
                          width: isSecSaleVolume ? "16%" : "18%",
                        }}
                      >
                        Share / Rate
                      </th>
                      {isSecSaleVolume && (
                        <>
                          <th
                            style={{
                              padding: "6px 6px",
                              textAlign: "center",
                              width: "9%",
                            }}
                          >
                            Adm.
                          </th>
                          <th
                            style={{
                              padding: "6px 6px",
                              textAlign: "right",
                              width: "12%",
                            }}
                          >
                            Avg / Adm
                          </th>
                        </>
                      )}
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "left",
                          width: isSecSaleVolume ? "15%" : "22%",
                        }}
                      >
                        Top Performer
                      </th>
                      <th
                        style={{
                          padding: "6px 6px",
                          textAlign: "right",
                          width: isSecSaleVolume ? "11%" : "14%",
                        }}
                      >
                        Top Amt
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {cards.map((card, rIdx) => {
                      const isOverall =
                        card.id?.startsWith("overall") ||
                        (Boolean(selectedBranchId) &&
                          card.id?.startsWith("region-"));
                      const topUser = card.users?.[0] || null;
                      return (
                        <tr
                          key={card.id || rIdx}
                          style={{
                            background: isOverall
                              ? "#f5f3ff"
                              : rIdx % 2 === 0
                                ? "#ffffff"
                                : "#f8fafc",
                            borderBottom: "1px solid #e2e8f0",
                          }}
                        >
                          <td
                            style={{
                              padding: "5px 6px",
                              fontWeight: 700,
                              color: isOverall ? "#4338ca" : "#0f172a",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {stripDivNum(card.title)}
                          </td>
                          <td
                            style={{
                              padding: "5px 6px",
                              textAlign: "right",
                              color: sec.pdfThemeColor,
                              fontWeight: 700,
                            }}
                          >
                            {formatPdfINR(card.totalAmount)}
                          </td>
                          <td
                            style={{
                              padding: "5px 6px",
                              textAlign: "center",
                              color: "#475569",
                            }}
                          >
                            {card.rateLabel || "-"}
                          </td>
                          {isSecSaleVolume && (
                            <>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "center",
                                }}
                              >
                                {card.customerCount !== undefined
                                  ? formatPdfCount(card.customerCount)
                                  : "-"}
                              </td>
                              <td
                                style={{
                                  padding: "5px 6px",
                                  textAlign: "right",
                                }}
                              >
                                {card.avgAmount !== undefined
                                  ? formatPdfINR(card.avgAmount)
                                  : "-"}
                              </td>
                            </>
                          )}
                          <td
                            style={{
                              padding: "5px 6px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {topUser?.name || "-"}
                          </td>
                          <td
                            style={{
                              padding: "5px 6px",
                              textAlign: "right",
                              fontWeight: 600,
                            }}
                          >
                            {topUser ? formatPdfINR(topUser.count) : "-"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}

            {/* Separate Table for Each Region / Branch */}
            {secPage.blocks.map((block, bIdx) => (
              <div
                key={block.key}
                style={{ marginTop: bIdx > 0 ? 14 : 0, marginBottom: 4 }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    fontSize: 10,
                    fontWeight: 700,
                    color: "#0f172a",
                    marginBottom: 5,
                  }}
                >
                  <span>
                    {block.heading} — {sec.title} ({block.totalRowsCount} Users)
                  </span>
                  <span style={{ color: sec.pdfThemeColor, fontWeight: 800 }}>
                    Total: {formatPdfINR(block.divTotal)}
                  </span>
                </div>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: 9,
                    tableLayout: "fixed",
                  }}
                >
                  <thead>
                    <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "center",
                          width: isSecSaleVolume ? "7%" : "8%",
                        }}
                      >
                        Rank
                      </th>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "left",
                          width: isSecSaleVolume ? "13%" : "14%",
                        }}
                      >
                        ID
                      </th>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "left",
                          width: isSecSaleVolume ? "29%" : "34%",
                        }}
                      >
                        User Name
                      </th>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "left",
                          width: isSecSaleVolume ? "17%" : "18%",
                        }}
                      >
                        {branchCards.length > 0 ? "Branch" : "Region"}
                      </th>
                      {isSecSaleVolume && (
                        <th
                          style={{
                            padding: "5.5px 5px",
                            textAlign: "center",
                            width: "8%",
                          }}
                        >
                          Adm.
                        </th>
                      )}
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "center",
                          width: "10%",
                        }}
                      >
                        Share
                      </th>
                      <th
                        style={{
                          padding: "5.5px 5px",
                          textAlign: "right",
                          width: "16%",
                        }}
                      >
                        {sec.title}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {block.rows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isSecSaleVolume ? 7 : 6}
                          style={{
                            padding: "12px 8px",
                            textAlign: "center",
                            color: "#94a3b8",
                          }}
                        >
                          No user records available for {block.cleanDivName}
                        </td>
                      </tr>
                    ) : (
                      block.rows.map((u, idx) => {
                        const parsed = splitUserLabel(u.name, u.id);
                        const amt = Math.round(Number(u.count || 0));
                        const sharePct =
                          block.divTotal > 0
                            ? `${((amt / block.divTotal) * 100).toFixed(1)}%`
                            : "0.0%";
                        return (
                          <tr
                            key={`${block.key}-${u.id || idx}`}
                            style={{
                              background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              borderBottom: "1px solid #e2e8f0",
                            }}
                          >
                            <td
                              style={{
                                padding: "4.5px 5px",
                                textAlign: "center",
                                color: "#64748b",
                                fontWeight: 600,
                              }}
                            >
                              {block.startRank + idx}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5px",
                                fontWeight: 700,
                                color: "#4f46e5",
                              }}
                            >
                              {parsed.code}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5px",
                                fontWeight: 600,
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {parsed.name}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5px",
                                color: "#475569",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {block.cleanDivName}
                            </td>
                            {isSecSaleVolume && (
                              <td
                                style={{
                                  padding: "4.5px 5px",
                                  textAlign: "center",
                                  color: "#475569",
                                  fontWeight: 600,
                                }}
                              >
                                {formatPdfCount(u.customer_count)}
                              </td>
                            )}
                            <td
                              style={{
                                padding: "4.5px 5px",
                                textAlign: "center",
                                color: "#475569",
                              }}
                            >
                              {sharePct}
                            </td>
                            <td
                              style={{
                                padding: "4.5px 5px",
                                textAlign: "right",
                                color: sec.pdfThemeColor,
                                fontWeight: 700,
                              }}
                            >
                              {formatPdfINR(amt)}
                            </td>
                          </tr>
                        );
                      })
                    )}

                    {block.showGrandTotal && (
                      <tr
                        style={{
                          background: "#f5f3ff",
                          borderTop: "2px solid #4f46e5",
                          fontWeight: 800,
                        }}
                      >
                        <td
                          colSpan={4}
                          style={{
                            padding: "5.5px 5px",
                            color: "#1e1b4b",
                          }}
                        >
                          {block.cleanDivName} GRAND TOTAL (
                          {block.totalRowsCount} Users)
                        </td>
                        {isSecSaleVolume && (
                          <td
                            style={{
                              padding: "5.5px 5px",
                              textAlign: "center",
                              color: "#1e1b4b",
                            }}
                          >
                            {formatPdfCount(block.divAdmCount)}
                          </td>
                        )}
                        <td
                          style={{
                            padding: "5.5px 5px",
                            textAlign: "center",
                            color: "#1e1b4b",
                          }}
                        >
                          100.0%
                        </td>
                        <td
                          style={{
                            padding: "5.5px 5px",
                            textAlign: "right",
                            color: sec.pdfThemeColor,
                          }}
                        >
                          {formatPdfINR(block.divTotal)}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>,
      );
    });
  });

  // ---------------------------------------------------------------------------
  // SECTION: Master User Performance Ledger (38 rows/page -> fills A4 page cleanly)
  // ---------------------------------------------------------------------------
  const MASTER_USERS_PER_PAGE = 38;
  const masterPageChunks = [];
  for (let i = 0; i < masterUsersList.length; i += MASTER_USERS_PER_PAGE) {
    masterPageChunks.push(masterUsersList.slice(i, i + MASTER_USERS_PER_PAGE));
  }
  if (masterPageChunks.length === 0) {
    masterPageChunks.push([]);
  }

  masterPageChunks.forEach((chunk, chunkIdx) => {
    const isLastMasterChunk = chunkIdx === masterPageChunks.length - 1;
    pagesList.push(
      <div
        key={`pdf-master-${chunkIdx}`}
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            `USER PERFORMANCE LEDGER ${
              masterPageChunks.length > 1
                ? `(${chunkIdx + 1}/${masterPageChunks.length})`
                : ""
            }${
              selectedRegionName
                ? ` — ${selectedRegionName.toUpperCase()}${selectedBranchName ? ` | ${selectedBranchName.toUpperCase()}` : ""}`
                : ""
            }`,
            `Consolidated Financial Matrix across All 6 Metrics (${masterUsersList.length} Users)`,
            "#0f172a",
          )}

          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: 9,
              tableLayout: "fixed",
            }}
          >
            <thead>
              <tr style={{ background: "#0f172a", color: "#ffffff" }}>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "left",
                    width: "9%",
                  }}
                >
                  ID
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "left",
                    width: "17%",
                  }}
                >
                  Name
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "left",
                    width: "11%",
                  }}
                >
                  {hasBranchBreakdown ? "Branch" : "Region"}
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "right",
                    width: "10%",
                  }}
                >
                  Total Coll.
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "right",
                    width: "9%",
                  }}
                >
                  New Pay
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "right",
                    width: "9%",
                  }}
                >
                  Re-Pay
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "right",
                    width: "10%",
                  }}
                >
                  Sale Vol.
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "center",
                    width: "6%",
                  }}
                >
                  Adm.
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "right",
                    width: "10%",
                  }}
                >
                  Collection
                </th>
                <th
                  style={{
                    padding: "6px 5px",
                    textAlign: "right",
                    width: "9%",
                  }}
                >
                  Pending
                </th>
              </tr>
            </thead>
            <tbody>
              {chunk.length === 0 ? (
                <tr>
                  <td
                    colSpan={10}
                    style={{
                      padding: "16px 8px",
                      textAlign: "center",
                      color: "#94a3b8",
                    }}
                  >
                    No user records found
                  </td>
                </tr>
              ) : (
                chunk.map((u, idx) => (
                  <tr
                    key={u.id || idx}
                    style={{
                      background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <td
                      style={{
                        padding: "4px 5px",
                        fontWeight: 700,
                        color: "#4f46e5",
                      }}
                    >
                      {u.view_user_id}
                    </td>
                    <td
                      style={{
                        padding: "4px 5px",
                        fontWeight: 600,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {u.user_name}
                    </td>
                    <td
                      style={{
                        padding: "4px 5px",
                        color: "#475569",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {u.regionName}
                    </td>
                    <td
                      style={{
                        padding: "4px 5px",
                        textAlign: "right",
                        color: "#059669",
                        fontWeight: 700,
                      }}
                    >
                      {formatPdfINR(u.total_collection)}
                    </td>
                    <td style={{ padding: "4px 5px", textAlign: "right" }}>
                      {formatPdfINR(u.new_payment)}
                    </td>
                    <td style={{ padding: "4px 5px", textAlign: "right" }}>
                      {formatPdfINR(u.re_payment)}
                    </td>
                    <td
                      style={{
                        padding: "4px 5px",
                        textAlign: "right",
                        color: "#4f46e5",
                        fontWeight: 700,
                      }}
                    >
                      {formatPdfINR(u.sale_volume)}
                    </td>
                    <td
                      style={{
                        padding: "4px 5px",
                        textAlign: "center",
                        color: "#475569",
                        fontWeight: 600,
                      }}
                    >
                      {formatPdfCount(u.customer_count)}
                    </td>
                    <td
                      style={{
                        padding: "4px 5px",
                        textAlign: "right",
                        color: "#c026d3",
                      }}
                    >
                      {formatPdfINR(u.collection)}
                    </td>
                    <td
                      style={{
                        padding: "4px 5px",
                        textAlign: "right",
                        color: "#dc2626",
                      }}
                    >
                      {formatPdfINR(u.pending_payment)}
                    </td>
                  </tr>
                ))
              )}

              {isLastMasterChunk && (
                <tr
                  style={{
                    background: "#f5f3ff",
                    borderTop: "2px solid #4f46e5",
                    fontWeight: 800,
                  }}
                >
                  <td
                    colSpan={3}
                    style={{
                      padding: "5.5px 5px",
                      color: "#1e1b4b",
                    }}
                  >
                    GRAND TOTAL ({masterUsersList.length} Users)
                  </td>
                  <td
                    style={{
                      padding: "5.5px 5px",
                      textAlign: "right",
                      color: "#059669",
                    }}
                  >
                    {formatPdfINR(totalCollectionSum)}
                  </td>
                  <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                    {formatPdfINR(totalNewPayment)}
                  </td>
                  <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                    {formatPdfINR(totalRePayment)}
                  </td>
                  <td
                    style={{
                      padding: "5.5px 5px",
                      textAlign: "right",
                      color: "#4f46e5",
                    }}
                  >
                    {formatPdfINR(totalSaleVolume)}
                  </td>
                  <td
                    style={{
                      padding: "5.5px 5px",
                      textAlign: "center",
                      color: "#1e1b4b",
                    }}
                  >
                    {formatPdfCount(totalAdmissions)}
                  </td>
                  <td
                    style={{
                      padding: "5.5px 5px",
                      textAlign: "right",
                      color: "#c026d3",
                    }}
                  >
                    {formatPdfINR(totalCollection)}
                  </td>
                  <td
                    style={{
                      padding: "5.5px 5px",
                      textAlign: "right",
                      color: "#dc2626",
                    }}
                  >
                    {formatPdfINR(totalPending)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>,
    );
  });

  // ---------------------------------------------------------------------------
  // SECTION 8: Payment Mode & Bank Breakdown (Dedicated Separate Page)
  // ---------------------------------------------------------------------------
  const pdfPaymentModes = accountsAnalytics.paymentModes || [];
  const pdfSubPaymentBanks = accountsAnalytics.subPaymentBanks || [];
  const pdfTotalModesAmt = accountsAnalytics.totalPaymentModesAmount || 0;
  const pdfTotalBanksAmt = accountsAnalytics.totalSubBanksAmount || 0;

  pagesList.push(
    <div
      key="pdf-payments-banks"
      className="accounts_pdf_page"
      style={PAGE_STYLE}
    >
      <div>
        {renderPageHeader(
          "8. PAYMENT MODE & BANK BREAKDOWN",
          "Payment Mode Distribution & Bank Settlement Attribution",
          "#4f46e5",
        )}

        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          Payment Modes Distribution (
          {accountsAnalytics.activePaymentModesCount} Active /{" "}
          {pdfPaymentModes.length} Channels)
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9.5,
            tableLayout: "fixed",
            marginBottom: 20,
          }}
        >
          <thead>
            <tr style={{ background: "#4338ca", color: "#ffffff" }}>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "9%",
                }}
              >
                Rank
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "left",
                  width: "47%",
                }}
              >
                Payment Mode
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "18%",
                }}
              >
                Share %
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "right",
                  width: "26%",
                }}
              >
                Amount (₹)
              </th>
            </tr>
          </thead>
          <tbody>
            {pdfPaymentModes.map((m, idx) => (
              <tr
                key={m.key}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td
                  style={{
                    padding: "5.5px 8px",
                    textAlign: "center",
                    color: "#64748b",
                    fontWeight: 600,
                  }}
                >
                  {idx + 1}
                </td>
                <td style={{ padding: "5.5px 8px", fontWeight: 700 }}>
                  {m.name}
                </td>
                <td
                  style={{
                    padding: "5.5px 8px",
                    textAlign: "center",
                    color: "#475569",
                  }}
                >
                  {m.share}%
                </td>
                <td
                  style={{
                    padding: "5.5px 8px",
                    textAlign: "right",
                    color: m.amount > 0 ? "#4f46e5" : "#94a3b8",
                    fontWeight: m.amount > 0 ? 700 : 400,
                  }}
                >
                  {formatPdfINR(m.amount)}
                </td>
              </tr>
            ))}
            <tr
              style={{
                background: "#f5f3ff",
                borderTop: "2px solid #4f46e5",
                fontWeight: 800,
              }}
            >
              <td colSpan={2} style={{ padding: "6px 8px", color: "#1e1b4b" }}>
                TOTAL PAYMENT MODES
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  color: "#1e1b4b",
                }}
              >
                {pdfTotalModesAmt > 0 ? "100.0%" : "0.0%"}
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "right",
                  color: "#4f46e5",
                }}
              >
                {formatPdfINR(pdfTotalModesAmt)}
              </td>
            </tr>
          </tbody>
        </table>

        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          Payment Banks Distribution ({accountsAnalytics.activeSubBanksCount}{" "}
          Active / {pdfSubPaymentBanks.length} Banks)
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9.5,
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr style={{ background: "#0f172a", color: "#ffffff" }}>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "9%",
                }}
              >
                Rank
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "left",
                  width: "33%",
                }}
              >
                Bank / Sub-Channel
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "left",
                  width: "18%",
                }}
              >
                Mode
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  width: "16%",
                }}
              >
                Share %
              </th>
              <th
                style={{
                  padding: "6px 8px",
                  textAlign: "right",
                  width: "24%",
                }}
              >
                Amount (₹)
              </th>
            </tr>
          </thead>
          <tbody>
            {pdfSubPaymentBanks.map((b, idx) => (
              <tr
                key={b.key}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td
                  style={{
                    padding: "5.5px 8px",
                    textAlign: "center",
                    color: "#64748b",
                    fontWeight: 600,
                  }}
                >
                  {idx + 1}
                </td>
                <td style={{ padding: "5.5px 8px", fontWeight: 700 }}>
                  {b.name}
                </td>
                <td style={{ padding: "5.5px 8px", color: "#475569" }}>
                  {b.parent}
                </td>
                <td
                  style={{
                    padding: "5.5px 8px",
                    textAlign: "center",
                    color: "#475569",
                  }}
                >
                  {b.share}%
                </td>
                <td
                  style={{
                    padding: "5.5px 8px",
                    textAlign: "right",
                    color: b.amount > 0 ? "#059669" : "#94a3b8",
                    fontWeight: b.amount > 0 ? 700 : 400,
                  }}
                >
                  {formatPdfINR(b.amount)}
                </td>
              </tr>
            ))}
            <tr
              style={{
                background: "#f5f3ff",
                borderTop: "2px solid #4f46e5",
                fontWeight: 800,
              }}
            >
              <td colSpan={3} style={{ padding: "6px 8px", color: "#1e1b4b" }}>
                TOTAL PAYMENT BANKS
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "center",
                  color: "#1e1b4b",
                }}
              >
                {pdfTotalBanksAmt > 0 ? "100.0%" : "0.0%"}
              </td>
              <td
                style={{
                  padding: "6px 8px",
                  textAlign: "right",
                  color: "#059669",
                }}
              >
                {formatPdfINR(pdfTotalBanksAmt)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>,
  );

  const totalPages = pagesList.length;

  return (
    <>
      {pagesList.map((pageEl, idx) =>
        React.cloneElement(pageEl, {
          children: (
            <>
              {pageEl.props.children}
              {renderPageFooter(idx + 1, totalPages)}
            </>
          ),
        }),
      )}
    </>
  );
}

export default function AccountsReport({
  onBack,
  summaryStartAndEndDate,
  roleIds,
}) {
  const downlineUsers = useSelector((state) => state.downlineusers) || [];
  const regionOptions = useSelector((state) => state.globalregionslist) || [];
  const permissions = useSelector((state) => state.userpermissions) || [];
  const hasAllRegionsPermission = permissions.includes(
    "View Reports Across All Regions",
  );

  const prevSelectedUserIdRef = useRef("[]");
  const selectedUserIdRef = useRef([]);
  const accountsUsersRef = useRef([]);
  const reportContentRef = useRef(null);
  const pdfExportRef = useRef(null);

  // Helper to determine role-based region from loginUserDetails
  const getRoleBasedRegionConfig = () => {
    try {
      const getLoginUserDetails = localStorage.getItem("loginUserDetails");
      const convertAsJson = getLoginUserDetails
        ? JSON.parse(getLoginUserDetails)
        : null;
      const userId = convertAsJson?.user_id
        ? String(convertAsJson.user_id).toUpperCase()
        : "";

      if (userId.startsWith("HUB")) {
        return { regionId: 3, disabled: true, viewUserId: userId };
      } else if (userId.startsWith("CHN")) {
        return { regionId: 1, disabled: true, viewUserId: userId };
      } else if (userId.startsWith("BNG")) {
        return { regionId: 2, disabled: true, viewUserId: userId };
      }
      return { regionId: null, disabled: false, viewUserId: userId };
    } catch (e) {
      console.error("Error reading loginUserDetails:", e);
    }
    return { regionId: null, disabled: false, viewUserId: "" };
  };

  const roleRegionConfig = getRoleBasedRegionConfig();

  // Filter state
  const [selectedDates, setSelectedDates] = useState([]);
  const [convenienceFeesType, setConvenienceFeesType] = useState("Yes"); // "Yes" or "No"
  const [accountsUsers, setAccountsUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.regionId,
  );
  const [isRegionDisabled, setIsRegionDisabled] = useState(
    roleRegionConfig.disabled,
  );
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);

  // Loading, refresh, and export states
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [activeTab, setActiveTab] = useState("summary"); // "summary" | "detailed"

  // Backend API Data State (Only fields from API response)
  const [reportData, setReportData] = useState({
    sale_volume: 0,
    gst_amount: 0,
    course_fees: 0,
    collection: 0,
    total_collection: 0,
    new_payment_collection: 0,
    re_payment_collection: 0,
    pending_payment: 0,
    need_to_verify: 0,
    verified: 0,
    rejected: 0,
    admission_total: 0,
    payments: {},
    subPaymentBanks: {},
    sale_volume_new: null,
    total_collection_new: null,
    pending_payment_new: null,
    new_payment_new: null,
    re_payment_new: null,
    collection_new: null,
    region_branches_usersCounts: [],
    accounts_region_reports: [],
  });
  const [globalReportData, setGlobalReportData] = useState(null);
  const globalReportCacheRef = useRef({ cacheKey: "", data: null });

  // Synchronize ref with selectedUserId
  useEffect(() => {
    selectedUserIdRef.current = selectedUserId;
  }, [selectedUserId]);

  // Initial Date Setup and Role-Based Region Selection
  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = getLoginUserDetails
      ? JSON.parse(getLoginUserDetails)
      : null;

    if (summaryStartAndEndDate && summaryStartAndEndDate.length === 2) {
      setSelectedDates(summaryStartAndEndDate);
    } else {
      const dates = getThisMonthDateRange();
      setSelectedDates(dates);
    }

    const userId = convertAsJson?.user_id
      ? String(convertAsJson.user_id).toUpperCase()
      : "";

    if (userId.startsWith("HUB")) {
      setSelectedRegionId(3);
      setIsRegionDisabled(true);
      getBranchesData(3);
    } else if (userId.startsWith("CHN")) {
      setSelectedRegionId(1);
      setIsRegionDisabled(true);
      getBranchesData(1);
    } else if (userId.startsWith("BNG")) {
      setSelectedRegionId(2);
      setIsRegionDisabled(true);
      getBranchesData(2);
    } else {
      setSelectedRegionId(null);
      setIsRegionDisabled(false);
    }
  }, [summaryStartAndEndDate]);

  // Initial Load when roleIds ready
  useEffect(() => {
    if (roleIds) {
      const roleConfig = getRoleBasedRegionConfig();
      fetchAccountsUsersData({
        startDate: summaryStartAndEndDate?.[0] || selectedDates?.[0],
        endDate: summaryStartAndEndDate?.[1] || selectedDates?.[1],
        regionId: roleConfig.regionId,
        branchId: null,
        convenienceFeesType: "Yes",
      });
    }
  }, [roleIds]);

  const fetchAccountsUsersData = async (overrides = {}) => {
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;
    const startDate =
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null;
    const endDate =
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null;
    const convenienceFees =
      overrides.convenienceFeesType !== undefined
        ? overrides.convenienceFeesType
        : convenienceFeesType;

    setIsLoading(true);
    const activeRoles = roleIds ? [roleIds.sale_role_id].filter(Boolean) : [];

    const payload = {
      ...(activeRoles.length > 0 && { roles: activeRoles }),
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      page: 1,
      limit: 1000,
    };

    try {
      const response = await getUsersByTheirRole(payload);
      const sale_users = response?.data?.data || [];

      const sale_downlines = downlineUsers.filter((downline) =>
        sale_users.some((user) => user.user_id === downline.user_id),
      );

      accountsUsersRef.current = sale_downlines;
      setAccountsUsers(sale_downlines);

      const defaultUserIds = hasAllRegionsPermission
        ? []
        : sale_downlines.map((su) => su.user_id);
      const resolvedUsers =
        Array.isArray(overrides.user_ids) && overrides.user_ids.length >= 1
          ? overrides.user_ids
          : selectedUserIdRef.current && selectedUserIdRef.current.length >= 1
            ? selectedUserIdRef.current
            : defaultUserIds;

      fetchAccountsData({
        startDate: startDate,
        endDate: endDate,
        regionId: regionId,
        branchId: branchId,
        user_ids: resolvedUsers,
        convenienceFeesType: convenienceFees,
      });
    } catch (error) {
      console.log("get accounts users error", error);
      accountsUsersRef.current = [];
      setAccountsUsers([]);
      const resolvedUsers =
        Array.isArray(overrides.user_ids) && overrides.user_ids.length >= 1
          ? overrides.user_ids
          : selectedUserIdRef.current && selectedUserIdRef.current.length >= 1
            ? selectedUserIdRef.current
            : [];
      fetchAccountsData({
        startDate: startDate,
        endDate: endDate,
        regionId: regionId,
        branchId: branchId,
        user_ids: resolvedUsers,
        convenienceFeesType: convenienceFees,
      });
    }
  };

  const handleSwitchTab = (nextTab, updatedFilters = null) => {
    if (nextTab === "summary" && updatedFilters) {
      const nextDates =
        Array.isArray(updatedFilters.selectedDates) &&
        updatedFilters.selectedDates.length === 2
          ? updatedFilters.selectedDates
          : selectedDates;
      const nextConv =
        updatedFilters.convenienceFeesType || convenienceFeesType;
      const nextReg =
        updatedFilters.selectedRegionId !== undefined
          ? updatedFilters.selectedRegionId
          : selectedRegionId;
      const nextBranch =
        updatedFilters.selectedBranchId !== undefined
          ? updatedFilters.selectedBranchId
          : selectedBranchId;
      const nextUsers = Array.isArray(updatedFilters.selectedUserId)
        ? updatedFilters.selectedUserId
        : [];

      setSelectedDates(nextDates);
      setConvenienceFeesType(nextConv);
      setSelectedRegionId(nextReg);
      setSelectedBranchId(nextBranch);
      selectedUserIdRef.current = nextUsers;
      prevSelectedUserIdRef.current = JSON.stringify(nextUsers);
      setSelectedUserId(nextUsers);

      if (nextReg) {
        getBranchesData(nextReg);
      } else {
        setFilterBranchOptions([]);
      }

      fetchAccountsUsersData({
        startDate: nextDates?.[0],
        endDate: nextDates?.[1],
        regionId: nextReg,
        branchId: nextBranch,
        convenienceFeesType: nextConv,
        user_ids: nextUsers,
      });
    }
    setActiveTab(nextTab);
  };

  // Fetch report counts from backend API
  const fetchAccountsData = (overrides = {}) => {
    getAccountsData(
      overrides.startDate !== undefined
        ? overrides.startDate
        : selectedDates?.[0] || null,
      overrides.endDate !== undefined
        ? overrides.endDate
        : selectedDates?.[1] || null,
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId,
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId,
      Array.isArray(overrides.user_ids) && overrides.user_ids.length >= 1
        ? overrides.user_ids
        : (selectedUserIdRef.current || selectedUserId).length >= 1
          ? selectedUserIdRef.current || selectedUserId
          : hasAllRegionsPermission
            ? []
            : (accountsUsersRef.current || []).map((su) => su.user_id),
      overrides.convenienceFeesType !== undefined
        ? overrides.convenienceFeesType
        : convenienceFeesType,
    );
  };

  const getAccountsData = async (
    startDate,
    endDate,
    regionId,
    branchId,
    user_ids,
    convenienceFees = convenienceFeesType,
  ) => {
    setIsLoading(true);
    const defaultUserIds = hasAllRegionsPermission
      ? []
      : (accountsUsersRef.current || []).map((su) => su.user_id);
    const activeSelectedUsers =
      selectedUserIdRef.current && selectedUserIdRef.current.length >= 1
        ? selectedUserIdRef.current
        : Array.isArray(user_ids) && user_ids.length >= 1
          ? user_ids
          : defaultUserIds;

    const startFmt = startDate
      ? moment(startDate).format("YYYY-MM-DD")
      : selectedDates?.[0]
        ? moment(selectedDates[0]).format("YYYY-MM-DD")
        : undefined;
    const endFmt = endDate
      ? moment(endDate).format("YYYY-MM-DD")
      : selectedDates?.[1]
        ? moment(selectedDates[1]).format("YYYY-MM-DD")
        : undefined;

    const payload = {
      start_date: startFmt,
      end_date: endFmt,
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
      user_ids: activeSelectedUsers,
      convenience_fees_type: convenienceFees,
    };

    const mapApiResponse = (apiData) => ({
      sale_volume:
        Number(
          apiData.sale_volume_new?.total !== undefined
            ? apiData.sale_volume_new.total
            : apiData.sale_volume,
        ) || 0,
      gst_amount: Number(apiData.gst_amount) || 0,
      course_fees: Number(apiData.course_fees) || 0,
      collection:
        Number(
          apiData.collection_new?.total !== undefined
            ? apiData.collection_new.total
            : apiData.collection,
        ) || 0,
      total_collection:
        Number(
          apiData.total_collection_new?.total !== undefined
            ? apiData.total_collection_new.total
            : apiData.total_collection,
        ) || 0,
      new_payment_collection:
        Number(
          apiData.new_payment_new?.total !== undefined
            ? apiData.new_payment_new.total
            : apiData.new_payment || apiData.new_payment_collection,
        ) || 0,
      re_payment_collection:
        Number(
          apiData.re_payment_new?.total !== undefined
            ? apiData.re_payment_new.total
            : apiData.re_payment || apiData.re_payment_collection,
        ) || 0,
      pending_payment:
        Number(
          apiData.pending_payment_new?.total !== undefined
            ? apiData.pending_payment_new.total
            : apiData.pending_payment,
        ) || 0,
      need_to_verify: Number(apiData.need_to_verify) || 0,
      verified: Number(apiData.verified) || 0,
      rejected: Number(apiData.rejected) || 0,
      admission_total: Number(apiData.admission_total) || 0,
      payments:
        apiData.payments && typeof apiData.payments === "object"
          ? apiData.payments
          : {},
      subPaymentBanks:
        apiData.subPaymentBanks && typeof apiData.subPaymentBanks === "object"
          ? apiData.subPaymentBanks
          : {},
      sale_volume_new: apiData.sale_volume_new || null,
      total_collection_new: apiData.total_collection_new || null,
      pending_payment_new: apiData.pending_payment_new || null,
      new_payment_new: apiData.new_payment_new || null,
      re_payment_new: apiData.re_payment_new || null,
      collection_new: apiData.collection_new || null,
      region_branches_usersCounts: Array.isArray(
        apiData.region_branches_usersCounts,
      )
        ? apiData.region_branches_usersCounts
        : [],
      accounts_region_reports: Array.isArray(apiData.accounts_region_reports)
        ? apiData.accounts_region_reports
        : [],
    });

    const baseCacheKey = hasAllRegionsPermission
      ? `all|${startFmt || ""}|${endFmt || ""}|${convenienceFees}|${JSON.stringify(activeSelectedUsers)}`
      : `reg|${startFmt || ""}|${endFmt || ""}|${convenienceFees}|${regionId || ""}`;
    const needsGlobalFetch = hasAllRegionsPermission
      ? Boolean(regionId || branchId) &&
        globalReportCacheRef.current.cacheKey !== baseCacheKey
      : globalReportCacheRef.current.cacheKey !== baseCacheKey;

    try {
      const filteredPromise = getAccountsReportsCounts(payload);
      const globalPromise = needsGlobalFetch
        ? getAccountsReportsCounts({
            start_date: startFmt,
            end_date: endFmt,
            ...(!hasAllRegionsPermission &&
              regionId && { region_id: regionId }),
            user_ids: hasAllRegionsPermission ? activeSelectedUsers : [],
            convenience_fees_type: convenienceFees,
          }).catch(() => null)
        : Promise.resolve(null);

      const [response, globalRes] = await Promise.all([
        filteredPromise,
        globalPromise,
      ]);
      const apiData =
        response?.data?.data || response?.data?.result || response?.data || {};

      if (apiData) {
        const mappedFiltered = mapApiResponse(apiData);
        setReportData(mappedFiltered);

        if (hasAllRegionsPermission && !regionId && !branchId) {
          globalReportCacheRef.current = {
            cacheKey: baseCacheKey,
            data: mappedFiltered,
          };
          setGlobalReportData(mappedFiltered);
        } else if (globalRes) {
          const gApiData =
            globalRes?.data?.data ||
            globalRes?.data?.result ||
            globalRes?.data ||
            {};
          if (gApiData && Object.keys(gApiData).length > 0) {
            const mappedGlobal = mapApiResponse(gApiData);
            globalReportCacheRef.current = {
              cacheKey: baseCacheKey,
              data: mappedGlobal,
            };
            setGlobalReportData(mappedGlobal);
          }
        }
      }
    } catch (error) {
      console.log("get accounts reports error", error);
      const errorMessage =
        error?.response?.data?.message ||
        error?.response?.data?.details ||
        "Failed to fetch accounts report counts";
      CommonMessage("error", errorMessage);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const getBranchesData = async (regionId) => {
    const payload = { region_id: regionId };
    try {
      const response = await getBranches(payload);
      const branch_data = response?.data?.result || [];
      if (branch_data.length >= 1) {
        if (regionId == 1 || regionId == 2) {
          const reordered = [
            ...branch_data.filter((item) => item.name !== "Online"),
            ...branch_data.filter((item) => item.name === "Online"),
          ];
          setFilterBranchOptions(reordered);
        } else {
          setFilterBranchOptions(branch_data);
          setSelectedBranchId(null);
        }
      } else {
        setFilterBranchOptions([]);
      }
    } catch (error) {
      setFilterBranchOptions([]);
      console.log("branches error", error);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    const DefaultStartDateAndEndDate = getThisMonthDateRange();
    setSelectedDates(DefaultStartDateAndEndDate);

    const roleConfig = getRoleBasedRegionConfig();
    setSelectedRegionId(roleConfig.regionId);
    setSelectedBranchId(null);
    setConvenienceFeesType("Yes");
    prevSelectedUserIdRef.current = "[]";
    selectedUserIdRef.current = [];
    setSelectedUserId([]);

    if (roleConfig.regionId) {
      getBranchesData(roleConfig.regionId);
    } else {
      setFilterBranchOptions([]);
    }

    fetchAccountsUsersData({
      startDate: DefaultStartDateAndEndDate[0],
      endDate: DefaultStartDateAndEndDate[1],
      regionId: roleConfig.regionId,
      branchId: null,
      convenienceFeesType: "Yes",
    });
  };

  const handleSelectUser = async (e) => {
    const value = e.target.value;
    selectedUserIdRef.current = value;
    setSelectedUserId(value);
  };

  const handleSelectUserBlur = async () => {
    const value =
      selectedUserIdRef.current !== undefined
        ? selectedUserIdRef.current
        : selectedUserId;
    const stringifiedValue = JSON.stringify(value || []);
    if (prevSelectedUserIdRef.current === stringifiedValue) {
      return;
    }
    prevSelectedUserIdRef.current = stringifiedValue;
    if (Array.isArray(value) && value.length <= 0) {
      fetchAccountsUsersData({ user_ids: [] });
    } else {
      fetchAccountsData({ user_ids: value });
    }
  };

  const handleConvenienceFeesChange = (newType) => {
    if (newType === convenienceFeesType) return;
    setConvenienceFeesType(newType);
    fetchAccountsData({ convenienceFeesType: newType });
  };

  // ---------------------------------------------------------------------------
  // Derived Analytics Data Model
  // ---------------------------------------------------------------------------
  const DAILY_COLLECTION_TARGET = 300000; // ₹3,00,000 (3L) per day

  const metricsReportData =
    hasAllRegionsPermission && globalReportData ? globalReportData : reportData;

  const accountsAnalytics = useMemo(() => {
    const saleVolume = Math.round(
      Number(
        metricsReportData.sale_volume_new?.total !== undefined
          ? metricsReportData.sale_volume_new.total
          : metricsReportData.sale_volume,
      ) || 0,
    );
    const gstAmount = Math.round(Number(metricsReportData.gst_amount) || 0);
    const courseFees = Math.round(Number(metricsReportData.course_fees) || 0);
    const collection = Math.round(
      Number(
        metricsReportData.collection_new?.total !== undefined
          ? metricsReportData.collection_new.total
          : metricsReportData.collection,
      ) || 0,
    );
    const totalCollection = Math.round(
      Number(
        metricsReportData.total_collection_new?.total !== undefined
          ? metricsReportData.total_collection_new.total
          : metricsReportData.total_collection,
      ) || 0,
    );
    const newPaymentCollection = Math.round(
      Number(
        metricsReportData.new_payment_new?.total !== undefined
          ? metricsReportData.new_payment_new.total
          : metricsReportData.new_payment ||
              metricsReportData.new_payment_collection,
      ) || 0,
    );
    const rePaymentCollection = Math.round(
      Number(
        metricsReportData.re_payment_new?.total !== undefined
          ? metricsReportData.re_payment_new.total
          : metricsReportData.re_payment ||
              metricsReportData.re_payment_collection,
      ) || 0,
    );
    const pendingPayment = Math.round(
      Number(
        metricsReportData.pending_payment_new?.total !== undefined
          ? metricsReportData.pending_payment_new.total
          : metricsReportData.pending_payment,
      ) || 0,
    );
    const needToVerify = Math.round(Number(reportData.need_to_verify) || 0);
    const verified = Math.round(Number(reportData.verified) || 0);
    const rejected = Math.round(Number(reportData.rejected) || 0);
    const admissionTotal = Number(metricsReportData.admission_total) || 0;

    // Inclusive calendar days difference calculation
    const startDate = selectedDates?.[0]
      ? moment(selectedDates[0]).startOf("day")
      : null;
    const endDate = selectedDates?.[1]
      ? moment(selectedDates[1]).startOf("day")
      : null;
    const daysDiff =
      startDate && endDate && startDate.isValid() && endDate.isValid()
        ? Math.max(1, endDate.diff(startDate, "days") + 1)
        : 1;

    // Daily Averages
    const saleVolumeDailyAvg = Math.round(saleVolume / daysDiff);
    const saleVolumeAvgPerAdmission =
      admissionTotal > 0 ? Math.round(saleVolume / admissionTotal) : 0;
    const courseFeesDailyAvg = Math.round(courseFees / daysDiff);
    const gstAmountDailyAvg = Math.round(gstAmount / daysDiff);
    const collectionDailyAvg = Math.round(collection / daysDiff);
    const totalCollectionDailyAvg = Math.round(totalCollection / daysDiff);
    const newPaymentCollectionDailyAvg = Math.round(
      newPaymentCollection / daysDiff,
    );
    const rePaymentCollectionDailyAvg = Math.round(
      rePaymentCollection / daysDiff,
    );
    const pendingPaymentDailyAvg = Math.round(pendingPayment / daysDiff);
    const needToVerifyDailyAvg = Math.round(needToVerify / daysDiff);
    const verifiedDailyAvg = Math.round(verified / daysDiff);
    const rejectedDailyAvg = Math.round(rejected / daysDiff);

    // Percentage ratios relative to total sale volume
    const calcRatio = (amount) => {
      if (!saleVolume || saleVolume <= 0) return "0.0%";
      return `${((amount / saleVolume) * 100).toFixed(1)}%`;
    };

    // Sale volume breakups percentages
    const courseFeesPercent =
      saleVolume > 0 ? ((courseFees / saleVolume) * 100).toFixed(1) : "0.0";
    const gstAmountPercent =
      saleVolume > 0 ? ((gstAmount / saleVolume) * 100).toFixed(1) : "0.0";

    // Collection Target (₹3L per day * number of filtered days) Evaluation
    const periodTarget = DAILY_COLLECTION_TARGET * daysDiff;
    const isTargetAchieved = totalCollection >= periodTarget;
    const targetAchievementPercent =
      periodTarget > 0
        ? ((totalCollection / periodTarget) * 100).toFixed(1)
        : "0.0";
    const targetDifference = Math.abs(totalCollection - periodTarget);

    // Verification pool and percentages
    const verificationTotal = verified + needToVerify + rejected;
    const verificationBase =
      verificationTotal > 0
        ? verificationTotal
        : totalCollection > 0
          ? totalCollection
          : saleVolume;

    const verifiedPercent =
      verificationBase > 0
        ? ((verified / verificationBase) * 100).toFixed(1)
        : "0.0";
    const needToVerifyPercent =
      verificationBase > 0
        ? ((needToVerify / verificationBase) * 100).toFixed(1)
        : "0.0";
    const rejectedPercent =
      verificationBase > 0
        ? ((rejected / verificationBase) * 100).toFixed(1)
        : "0.0";

    const collectionRatioNum =
      saleVolume > 0 ? (collection / saleVolume) * 100 : 0;
    const pendingRatioNum =
      saleVolume > 0 ? (pendingPayment / saleVolume) * 100 : 0;
    const verifyRatioNum =
      verificationBase > 0 ? (needToVerify / verificationBase) * 100 : 0;

    // Payment Modes & Sub-Payment Banks (from filtered reportData)
    const rawPaymentsObj = reportData.payments || {};
    const rawModes = PAYMENT_MODE_CONFIG.map((cfg) => ({
      ...cfg,
      amount: Math.round(Number(rawPaymentsObj[cfg.key]) || 0),
    }));
    const totalPaymentModesAmount = rawModes.reduce(
      (acc, curr) => acc + curr.amount,
      0,
    );
    const paymentModes = rawModes
      .map((item) => ({
        ...item,
        share:
          totalPaymentModesAmount > 0
            ? Number(((item.amount / totalPaymentModesAmount) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
    const activePaymentModesCount = paymentModes.filter(
      (m) => m.amount > 0,
    ).length;

    const rawSubBanksObj = reportData.subPaymentBanks || {};
    const knownSubBankKeys = new Set(SUB_PAYMENT_BANK_CONFIG.map((b) => b.key));
    const extraSubBanks = Object.keys(rawSubBanksObj)
      .filter((k) => !knownSubBankKeys.has(k))
      .map((k) => ({
        key: k,
        name: formatFallbackPaymentLabel(k),
        parent: "Bank",
      }));
    const rawSubBanks = [...SUB_PAYMENT_BANK_CONFIG, ...extraSubBanks].map(
      (cfg) => ({
        ...cfg,
        amount: Math.round(Number(rawSubBanksObj[cfg.key]) || 0),
      }),
    );
    const totalSubBanksAmount = rawSubBanks.reduce(
      (acc, curr) => acc + curr.amount,
      0,
    );
    const subPaymentBanks = rawSubBanks
      .map((item) => ({
        ...item,
        share:
          totalSubBanksAmount > 0
            ? Number(((item.amount / totalSubBanksAmount) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
    const activeSubBanksCount = subPaymentBanks.filter(
      (b) => b.amount > 0,
    ).length;

    return {
      saleVolume,
      gstAmount,
      courseFees,
      collection,
      totalCollection,
      newPaymentCollection,
      rePaymentCollection,
      pendingPayment,
      needToVerify,
      verified,
      rejected,
      admissionTotal,
      daysDiff,
      saleVolumeDailyAvg,
      saleVolumeAvgPerAdmission,
      courseFeesDailyAvg,
      gstAmountDailyAvg,
      collectionDailyAvg,
      totalCollectionDailyAvg,
      newPaymentCollectionDailyAvg,
      rePaymentCollectionDailyAvg,
      pendingPaymentDailyAvg,
      needToVerifyDailyAvg,
      verifiedDailyAvg,
      rejectedDailyAvg,
      courseFeesPercent,
      gstAmountPercent,
      periodTarget,
      isTargetAchieved,
      targetAchievementPercent,
      targetDifference,
      verificationTotal,
      verifiedPercent,
      needToVerifyPercent,
      rejectedPercent,
      salesCollectionRatio: calcRatio(collection),
      collectionRatio: calcRatio(totalCollection),
      newPaymentRatio: calcRatio(newPaymentCollection),
      rePaymentRatio: calcRatio(rePaymentCollection),
      pendingRatio: calcRatio(pendingPayment),
      verifyRatio: `${needToVerifyPercent}%`,
      collectionRatioNum: Math.min(100, Math.max(0, collectionRatioNum)),
      pendingRatioNum: Math.min(100, Math.max(0, pendingRatioNum)),
      verifyRatioNum: Math.min(100, Math.max(0, verifyRatioNum)),
      paymentModes,
      subPaymentBanks,
      totalPaymentModesAmount,
      totalSubBanksAmount,
      activePaymentModesCount,
      activeSubBanksCount,
    };
  }, [reportData, metricsReportData, selectedDates]);

  // ---------------------------------------------------------------------------
  // Dynamic Regional / Branch Cards Builder for the 6 Accounts Metrics
  // Integrates the updated API response with _new objects containing user_customer_counts
  // ---------------------------------------------------------------------------
  const buildRegionalCardsData = (
    metricKey,
    overallTotalValue,
    themeColor = "#0284c7",
    newKey = null,
  ) => {
    // 1. Resolve which _new object in reportData contains the user_customer_counts
    const resolvedNewKey =
      newKey ||
      `${metricKey}_new` ||
      (metricKey === "new_payment_collection" ? "new_payment_new" : "") ||
      (metricKey === "re_payment_collection" ? "re_payment_new" : "");

    const newMetricData =
      metricsReportData?.[resolvedNewKey] ||
      metricsReportData?.[`${metricKey}_new`] ||
      (metricKey === "new_payment_collection"
        ? metricsReportData?.new_payment_new
        : null) ||
      (metricKey === "re_payment_collection"
        ? metricsReportData?.re_payment_new
        : null);

    // Check if API has returned regional data for this metric
    const rawRegions =
      newMetricData?.user_customer_counts ||
      metricsReportData?.[`${metricKey}_regions`] ||
      metricsReportData?.region_branches_usersCounts ||
      metricsReportData?.accounts_region_reports;

    let apiRegions =
      Array.isArray(rawRegions) && rawRegions.length > 0
        ? rawRegions
        : DEFAULT_ACCOUNTS_REGIONS;

    // If accountsUsers are present from getUsersByTheirRole and apiRegions is default, enrich them:
    if (
      (!rawRegions || rawRegions.length === 0) &&
      Array.isArray(accountsUsers) &&
      accountsUsers.length > 0
    ) {
      const hubList = [];
      const chnList = [];
      const bngList = [];

      accountsUsers.forEach((u) => {
        const code = String(u.view_user_id || u.user_id || "").toUpperCase();
        const userObj = {
          user_id: u.user_id || u.view_user_id,
          view_user_id: u.view_user_id,
          user_name: u.user_name || u.name,
          amount: Math.round(
            Number(u.amount !== undefined ? u.amount : u[metricKey] || 0) || 0,
          ),
          count: Math.round(
            Number(u.amount !== undefined ? u.amount : u[metricKey] || 0) || 0,
          ),
        };
        if (
          u.region_id === 3 ||
          u.region_id === "3" ||
          code.startsWith("HUB")
        ) {
          hubList.push(userObj);
        } else if (
          u.region_id === 1 ||
          u.region_id === "1" ||
          code.startsWith("CHN")
        ) {
          chnList.push(userObj);
        } else if (
          u.region_id === 2 ||
          u.region_id === "2" ||
          code.startsWith("BNG")
        ) {
          bngList.push(userObj);
        }
      });

      apiRegions = DEFAULT_ACCOUNTS_REGIONS.map((reg) => {
        let usersForReg = [];
        if (reg.region_id === 3 && hubList.length > 0) usersForReg = hubList;
        else if (reg.region_id === 1 && chnList.length > 0)
          usersForReg = chnList;
        else if (reg.region_id === 2 && bngList.length > 0)
          usersForReg = bngList;

        if (usersForReg.length > 0) {
          return {
            ...reg,
            branches: reg.branches.map((b, bIdx) => ({
              ...b,
              users: bIdx === 0 ? usersForReg : [],
            })),
          };
        }
        return reg;
      });
    }

    const REGION_PALETTE = [
      "#0284c7", // Sky Blue
      "#4f46e5", // Indigo
      "#ea580c", // Orange
      "#10b981", // Emerald
      "#ec4899", // Pink
      "#8b5cf6", // Purple
      "#06b6d4", // Cyan
      "#f59e0b", // Amber
    ];

    const activeRegionId =
      selectedRegionId !== null &&
      selectedRegionId !== undefined &&
      selectedRegionId !== "" &&
      selectedRegionId !== "null"
        ? selectedRegionId
        : null;

    const activeBranchId =
      selectedBranchId !== null &&
      selectedBranchId !== undefined &&
      selectedBranchId !== "" &&
      selectedBranchId !== "null"
        ? selectedBranchId
        : null;

    // Calculate Overall Total and all users across all regions
    const allUsersMap = {};
    let calculatedTotal = 0;

    apiRegions.forEach((reg) => {
      let calculatedRegTotal = 0;
      (reg.branches || []).forEach((br) => {
        (br.users || []).forEach((u) => {
          const key = u.user_id || u.view_user_id || u.user_name;
          const amount = Math.round(
            Number(
              u.amount !== undefined
                ? u.amount
                : u[metricKey] || u.count || u.customer_count,
            ) || 0,
          );
          const admCount = Number(u.customer_count || 0);
          calculatedRegTotal += amount;
          const displayName = u.view_user_id
            ? `${u.view_user_id} - ${u.user_name}`
            : u.user_name;

          if (!allUsersMap[key]) {
            allUsersMap[key] = {
              id: key,
              name: displayName,
              count: amount,
              customer_count: admCount,
            };
          } else {
            allUsersMap[key].count += amount;
            allUsersMap[key].customer_count += admCount;
          }
        });
      });

      const regAmt = Math.round(
        Number(
          reg.total !== undefined
            ? reg.total
            : reg[metricKey] || reg.total_count || reg.total_amount,
        ) ||
          calculatedRegTotal ||
          0,
      );
      calculatedTotal += regAmt;
    });

    const overallTotal = Math.round(
      Number(
        newMetricData?.total !== undefined
          ? newMetricData.total
          : overallTotalValue,
      ) ||
        calculatedTotal ||
        0,
    );
    const overallUsers = Object.values(allUsersMap).sort(
      (a, b) => b.count - a.count,
    );

    const isSaleVolume = metricKey === "sale_volume";
    let overallCustomerCount = 0;
    if (isSaleVolume) {
      overallCustomerCount =
        Number(metricsReportData.admission_total) ||
        apiRegions.reduce((sum, reg) => {
          const c =
            Number(
              reg.total_customer_count !== undefined
                ? reg.total_customer_count
                : reg.customer_count,
            ) ||
            (reg.branches || []).reduce(
              (bSum, br) => bSum + (Number(br.customer_count) || 0),
              0,
            );
          return sum + c;
        }, 0);
    }
    const overallAvg =
      overallCustomerCount > 0
        ? Math.round(overallTotal / overallCustomerCount)
        : 0;

    const overallCard = {
      id: "overall",
      title: "1. OVERALL",
      totalAmount: overallTotal,
      totalFormatted:
        overallTotal > 0
          ? `₹${Math.round(overallTotal).toLocaleString("en-IN")}`
          : "0",
      rateLabel: "TOTAL",
      color: themeColor,
      customerCount: isSaleVolume ? overallCustomerCount : undefined,
      avgAmount: isSaleVolume ? overallAvg : undefined,
      users: overallUsers,
    };

    // Helper to build a region card
    const buildRegionCard = (reg, cardIndex, customRateLabel = null) => {
      const regUsersMap = {};
      let calculatedRegTotal = 0;

      (reg.branches || []).forEach((br) => {
        (br.users || []).forEach((u) => {
          const key = u.user_id || u.view_user_id || u.user_name;
          const amount = Math.round(
            Number(
              u.amount !== undefined
                ? u.amount
                : u[metricKey] || u.count || u.customer_count,
            ) || 0,
          );
          const admCount = Number(u.customer_count || 0);
          calculatedRegTotal += amount;
          const displayName = u.view_user_id
            ? `${u.view_user_id} - ${u.user_name}`
            : u.user_name;

          if (!regUsersMap[key]) {
            regUsersMap[key] = {
              id: key,
              viewUserId: u.view_user_id || "",
              name: displayName,
              count: amount,
              customer_count: admCount,
            };
          } else {
            regUsersMap[key].count += amount;
            regUsersMap[key].customer_count += admCount;
          }
        });
      });

      const regUsers = Object.values(regUsersMap).sort(
        (a, b) => b.count - a.count,
      );
      const regCount = Math.round(
        Number(
          reg.total !== undefined
            ? reg.total
            : reg[metricKey] || reg.total_count || reg.total_amount,
        ) ||
          calculatedRegTotal ||
          0,
      );

      const pct =
        overallTotal > 0 ? ((regCount / overallTotal) * 100).toFixed(1) : "0.0";

      let regCustomerCount = 0;
      if (isSaleVolume) {
        regCustomerCount =
          Number(
            reg.total_customer_count !== undefined
              ? reg.total_customer_count
              : reg.customer_count,
          ) || 0;
        if (!regCustomerCount && Array.isArray(reg.branches)) {
          regCustomerCount = reg.branches.reduce(
            (sum, b) => sum + (Number(b.customer_count) || 0),
            0,
          );
        }
      }
      const regAvg =
        regCustomerCount > 0 ? Math.round(regCount / regCustomerCount) : 0;

      const regName = String(reg.region || reg.region_name || "").toUpperCase();

      return {
        id: `region-${reg.region_id || cardIndex}`,
        title: `${cardIndex}. ${regName}`,
        totalAmount: regCount,
        totalFormatted:
          regCount > 0
            ? `₹${Math.round(regCount).toLocaleString("en-IN")}`
            : "0",
        rateLabel:
          customRateLabel !== null
            ? customRateLabel
            : `${pct}% In ${reg.region || reg.region_name}`,
        color: themeColor,
        customerCount: isSaleVolume ? regCustomerCount : undefined,
        avgAmount: isSaleVolume ? regAvg : undefined,
        users: regUsers,
      };
    };

    // Helper to build a branch card
    const buildBranchCard = (
      br,
      cardIndex,
      baseTotal = overallTotal,
      regName = "",
      options = {},
    ) => {
      const brUsers = (br.users || [])
        .map((u) => ({
          id: u.user_id || u.view_user_id || u.user_name,
          viewUserId: u.view_user_id || "",
          name: u.view_user_id
            ? `${u.view_user_id} - ${u.user_name}`
            : u.user_name,
          count: Math.round(
            Number(
              u.amount !== undefined
                ? u.amount
                : u[metricKey] || u.count || u.customer_count,
            ) || 0,
          ),
          customer_count: Number(u.customer_count || 0),
        }))
        .sort((a, b) => b.count - a.count);

      const calculatedBrTotal = brUsers.reduce((sum, u) => sum + u.count, 0);
      const brCount = Math.round(
        Number(
          br.total !== undefined
            ? br.total
            : br[metricKey] || br.total_count || br.total_amount,
        ) ||
          calculatedBrTotal ||
          0,
      );

      // Calculate percentage against the overall amount, not the regional amount
      const targetBase = baseTotal > 0 ? baseTotal : overallTotal;
      const pct =
        targetBase > 0 ? ((brCount / targetBase) * 100).toFixed(1) : "0.0";

      let brCustomerCount = 0;
      if (isSaleVolume) {
        brCustomerCount = Number(br.customer_count) || 0;
      }
      const brAvg =
        brCustomerCount > 0 ? Math.round(brCount / brCustomerCount) : 0;

      const branchName = String(br.branch_name || br.name || "").toUpperCase();
      const cardTitle = options.customTitle
        ? `${cardIndex}. ${options.customTitle}`
        : `${cardIndex}. ${branchName}`;
      const rateLabel =
        options.useOfRegionLabel && regName
          ? `${pct}% of ${regName}`
          : `${pct}% In ${br.branch_name || br.name}`;

      return {
        id: `branch-${br.branch_id || cardIndex}`,
        title: cardTitle,
        totalAmount: brCount,
        totalFormatted:
          brCount > 0 ? `₹${Math.round(brCount).toLocaleString("en-IN")}` : "0",
        rateLabel,
        color: themeColor,
        customerCount: isSaleVolume ? brCustomerCount : undefined,
        avgAmount: isSaleVolume ? brAvg : undefined,
        users: brUsers,
      };
    };

    // Helper to check if a region is HUB
    const isRegHub = (reg) => {
      if (!reg) return false;
      const regId = String(reg.region_id || reg.id || "");
      const regName = String(reg.region || reg.region_name || "")
        .toLowerCase()
        .trim();
      return regId === "3" || regName === "hub";
    };

    // -------------------------------------------------------------------------
    // Restricted Users (!hasAllRegionsPermission):
    // - NEVER show 1. OVERALL card
    // - Card 1: Region Benchmark (1. <REGION> -> REGION TOTAL, all region users)
    // - Tier 2 (Regional Manager, 2+ branches): 2..N branch cards with "% of <Region>"
    // - Tier 3 (Branch/Team Lead, 2+ downliners in 1 branch): "<BRANCH> (MY TEAM)" with "% of <Region>"
    //   (omits Virtual card if HUB team covers the whole region)
    // - Tier 4 (Individual Executive / 1 downliner):
    //   - HUB (single branch): ONLY "1. <REGION> PEER RANKING" (omits redundant 1-user Virtual card)
    //   - Multi-branch region (Chennai/Bangalore): "1. <REGION> PEER RANKING" + "2. <BRANCH>" (full branch peers)
    // -------------------------------------------------------------------------
    if (!hasAllRegionsPermission) {
      const extractRegionsList = (srcReport) => {
        if (!srcReport) return [];
        const srcMetric =
          srcReport?.[resolvedNewKey] ||
          srcReport?.[`${metricKey}_new`] ||
          (metricKey === "new_payment_collection"
            ? srcReport?.new_payment_new
            : null) ||
          (metricKey === "re_payment_collection"
            ? srcReport?.re_payment_new
            : null);
        const rawList =
          srcMetric?.user_customer_counts ||
          srcReport?.[`${metricKey}_regions`] ||
          srcReport?.region_branches_usersCounts ||
          srcReport?.accounts_region_reports;
        return Array.isArray(rawList) ? rawList : [];
      };

      const hasRealFilteredRegions =
        Array.isArray(rawRegions) && rawRegions.length > 0;
      const downlinerRegions = hasRealFilteredRegions ? rawRegions : apiRegions;
      const allUsersRegions = extractRegionsList(globalReportData);
      const effectiveRegionPool =
        allUsersRegions.length > 0 ? allUsersRegions : downlinerRegions;

      const matchReg = (list) =>
        (activeRegionId
          ? list.find(
              (r) =>
                String(r.region_id) === String(activeRegionId) ||
                String(r.id) === String(activeRegionId) ||
                String(r.region || r.region_name || "")
                  .toLowerCase()
                  .trim() === String(activeRegionId).toLowerCase().trim(),
            )
          : null) || list[0];

      const regionForAllUsers = matchReg(effectiveRegionPool);
      const regionForDownliners = matchReg(downlinerRegions);
      const isSingleUserScope =
        selectedUserId.length === 0 &&
        (accountsUsers?.length > 0
          ? accountsUsers.length
          : downlineUsers?.length || 0) <= 1;

      const cards = [];
      let regCardTotal = overallTotal;
      let regCardUsersCount = 0;

      if (regionForAllUsers) {
        const regCard = buildRegionCard(regionForAllUsers, 1, "REGION TOTAL");
        const regDisplayUpper = String(
          regionForAllUsers.region || regionForAllUsers.region_name || "",
        ).toUpperCase();
        if (isSingleUserScope) {
          regCard.title = `1. ${regDisplayUpper} PEER RANKING`;
        }
        regCardTotal = regCard.totalAmount;
        regCardUsersCount = regCard.users?.length || 0;
        cards.push(regCard);
      }

      const activeFilterIds =
        selectedUserId.length > 0
          ? selectedUserId
          : accountsUsers?.length > 0
            ? accountsUsers.map((u) => u.user_id)
            : downlineUsers?.length > 0
              ? downlineUsers.map((u) => u.user_id)
              : roleRegionConfig.viewUserId
                ? [roleRegionConfig.viewUserId]
                : [];
      const allowedSet = new Set(
        activeFilterIds.map((id) => String(id).trim()).filter(Boolean),
      );

      let rawDownlinerBranches = [];
      if (isSingleUserScope && regionForAllUsers?.branches) {
        // For individual executives in multi-branch regions (Chennai/Bangalore),
        // show the full branch peer group they belong to rather than a 1-row duplicate.
        rawDownlinerBranches = (regionForAllUsers.branches || []).filter((br) =>
          (br.users || []).some(
            (u) =>
              allowedSet.has(String(u.user_id || "").trim()) ||
              allowedSet.has(String(u.view_user_id || "").trim()),
          ),
        );
      } else if (hasRealFilteredRegions && regionForDownliners?.branches) {
        rawDownlinerBranches = regionForDownliners.branches;
      } else if (regionForAllUsers?.branches) {
        rawDownlinerBranches = (regionForAllUsers.branches || [])
          .map((br) => {
            const matchedUsers = (br.users || []).filter(
              (u) =>
                allowedSet.has(String(u.user_id || "").trim()) ||
                allowedSet.has(String(u.view_user_id || "").trim()),
            );
            if (matchedUsers.length === 0) return null;
            const brTotal = matchedUsers.reduce(
              (sum, u) =>
                sum +
                (Number(
                  u.amount !== undefined
                    ? u.amount
                    : u[metricKey] || u.count || 0,
                ) || 0),
              0,
            );
            const brCust = matchedUsers.reduce(
              (sum, u) => sum + (Number(u.customer_count) || 0),
              0,
            );
            return {
              ...br,
              total: brTotal,
              customer_count: brCust,
              users: matchedUsers,
            };
          })
          .filter(Boolean);
      } else {
        rawDownlinerBranches = regionForDownliners?.branches || [];
      }

      const matchingBranches = activeBranchId
        ? rawDownlinerBranches.filter(
            (b) =>
              String(b.branch_id || b.id) === String(activeBranchId) ||
              String(b.branch_name || b.name || "")
                .toLowerCase()
                .trim() === String(activeBranchId).toLowerCase().trim(),
          )
        : rawDownlinerBranches;

      const regDisplayName =
        regionForAllUsers?.region ||
        regionForAllUsers?.region_name ||
        regionForDownliners?.region ||
        regionForDownliners?.region_name ||
        "";

      const isSingleBranchHub =
        isRegHub(regionForAllUsers || regionForDownliners) &&
        matchingBranches.length <= 1;

      if (!(isSingleUserScope && isSingleBranchHub)) {
        const isTeamLeadSingleBranch =
          !isSingleUserScope && matchingBranches.length === 1;

        matchingBranches.forEach((br) => {
          // If a HUB Lead manages every user in the region, omit duplicate Virtual card
          if (
            isSingleBranchHub &&
            (br.users?.length || 0) >= regCardUsersCount &&
            regCardUsersCount > 0
          ) {
            return;
          }

          const brNameUpper = String(
            br.branch_name || br.name || "",
          ).toUpperCase();
          const showFilteredSuffix = selectedUserId.length > 0;
          const showMyTeamSuffix =
            !showFilteredSuffix &&
            isTeamLeadSingleBranch &&
            ((br.users?.length || 0) < regCardUsersCount || isSingleBranchHub);

          cards.push(
            buildBranchCard(
              br,
              cards.length + 1,
              regCardTotal > 0 ? regCardTotal : overallTotal,
              regDisplayName,
              {
                customTitle: showFilteredSuffix
                  ? `${brNameUpper} (FILTERED)`
                  : showMyTeamSuffix
                    ? `${brNameUpper}`
                    : null,
                useOfRegionLabel: true,
              },
            ),
          );
        });
      }

      return cards;
    }

    // -------------------------------------------------------------------------
    // State 3: Branch selected (All-Regions Admin)
    // Show: 1. Region Card (e.g. 1. CHENNAI), 2. Selected Branch Card (e.g. 2. VELACHERY)
    // -------------------------------------------------------------------------
    if (activeBranchId) {
      let selectedReg = null;
      if (activeRegionId) {
        selectedReg = apiRegions.find(
          (r) =>
            String(r.region_id) === String(activeRegionId) ||
            String(r.id) === String(activeRegionId) ||
            String(r.region || r.region_name || "")
              .toLowerCase()
              .trim() === String(activeRegionId).toLowerCase().trim(),
        );
      }
      if (!selectedReg) {
        selectedReg = apiRegions.find((r) =>
          (r.branches || []).some(
            (b) =>
              String(b.branch_id || b.id) === String(activeBranchId) ||
              String(b.branch_name || b.name || "")
                .toLowerCase()
                .trim() === String(activeBranchId).toLowerCase().trim(),
          ),
        );
      }
      if (!selectedReg) selectedReg = apiRegions[0];

      // If HUB region, show Overall card and HUB Card, don't show Virtual branch card
      if (isRegHub(selectedReg)) {
        const regionCard = buildRegionCard(selectedReg, 2);
        return [overallCard, regionCard];
      }

      const regionCard = buildRegionCard(selectedReg, 1);
      const regTotal = regionCard.totalAmount;

      const selectedBranch =
        (selectedReg?.branches || []).find(
          (b) =>
            String(b.branch_id || b.id) === String(activeBranchId) ||
            String(b.branch_name || b.name || "")
              .toLowerCase()
              .trim() === String(activeBranchId).toLowerCase().trim(),
        ) || (selectedReg?.branches || [])[0];

      if (selectedBranch) {
        const branchCard = buildBranchCard(
          selectedBranch,
          2,
          overallTotal,
          selectedReg?.region || selectedReg?.region_name,
        );
        return [regionCard, branchCard];
      }

      return [regionCard];
    }

    // -------------------------------------------------------------------------
    // State 2: Region selected, no branch selected
    // Show: 1. OVERALL, 2. Region Card (e.g. 2. CHENNAI), 3..N. Region's branch cards
    // -------------------------------------------------------------------------
    if (activeRegionId) {
      const selectedReg =
        apiRegions.find(
          (r) =>
            String(r.region_id) === String(activeRegionId) ||
            String(r.id) === String(activeRegionId) ||
            String(r.region || r.region_name || "")
              .toLowerCase()
              .trim() === String(activeRegionId).toLowerCase().trim(),
        ) || apiRegions[0];

      if (!selectedReg) return [overallCard];

      const regionCard = buildRegionCard(selectedReg, 2);
      const regTotal = regionCard.totalAmount;

      // If HUB region, show Overall card and HUB Card, don't show Virtual branch card
      if (isRegHub(selectedReg)) {
        return [overallCard, regionCard];
      }

      // Filter out Virtual branch if any
      const validBranches = (selectedReg.branches || []).filter(
        (br) =>
          String(br.branch_name || br.name || "")
            .toLowerCase()
            .trim() !== "virtual",
      );

      const branchCards = validBranches.map((br, bIdx) =>
        buildBranchCard(
          br,
          bIdx + 3,
          overallTotal,
          selectedReg.region || selectedReg.region_name,
        ),
      );

      return [overallCard, regionCard, ...branchCards];
    }

    // -------------------------------------------------------------------------
    // State 1: Neither Region nor Branch selected
    // Show: 1. OVERALL, 2. HUB, 3. CHENNAI, 4. BANGALORE
    // -------------------------------------------------------------------------
    const PREFERRED_REGION_ORDER = ["hub", "chennai", "bangalore"];
    const sortedRegions = [...apiRegions].sort((a, b) => {
      const nameA = String(a.region || a.region_name || "")
        .toLowerCase()
        .trim();
      const nameB = String(b.region || b.region_name || "")
        .toLowerCase()
        .trim();
      const idxA = PREFERRED_REGION_ORDER.indexOf(nameA);
      const idxB = PREFERRED_REGION_ORDER.indexOf(nameB);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return nameA.localeCompare(nameB);
    });

    const regionCards = sortedRegions.map((reg, idx) =>
      buildRegionCard(reg, idx + 2),
    );

    return [overallCard, ...regionCards];
  };

  const ACCOUNTS_SECTIONS_CONFIG = [
    {
      id: "total_collection",
      metricKey: "total_collection",
      newKey: "total_collection_new",
      title: "Total Collection",
      icon: <TbTargetArrow style={{ color: "#059669" }} size={19} />,
      badgeBg: "#ecfdf5",
      badgeColor: "#059669",
      themeColor: "#059669",
      totalAmount: Math.round(
        Number(
          metricsReportData.total_collection_new?.total !== undefined
            ? metricsReportData.total_collection_new.total
            : metricsReportData.total_collection,
        ) || 0,
      ),
    },
    {
      id: "new_payment",
      metricKey: "new_payment",
      newKey: "new_payment_new",
      title: "New Payment Collection",
      icon: <LuIndianRupee style={{ color: "#0284c7" }} size={18} />,
      badgeBg: "#f0f9ff",
      badgeColor: "#0284c7",
      themeColor: "#0284c7",
      totalAmount: Math.round(
        Number(
          metricsReportData.new_payment_new?.total !== undefined
            ? metricsReportData.new_payment_new.total
            : metricsReportData.new_payment_collection ||
                metricsReportData.new_payment,
        ) || 0,
      ),
    },
    {
      id: "re_payment",
      metricKey: "re_payment",
      newKey: "re_payment_new",
      title: "Re-Payment Collection",
      icon: <LuRefreshCw style={{ color: "#ea580c" }} size={18} />,
      badgeBg: "#fff7ed",
      badgeColor: "#ea580c",
      themeColor: "#ea580c",
      totalAmount: Math.round(
        Number(
          metricsReportData.re_payment_new?.total !== undefined
            ? metricsReportData.re_payment_new.total
            : metricsReportData.re_payment_collection ||
                metricsReportData.re_payment,
        ) || 0,
      ),
    },
    {
      id: "sale_volume",
      metricKey: "sale_volume",
      newKey: "sale_volume_new",
      title: "Sale Volume",
      icon: <FiTrendingUp style={{ color: "#4f46e5" }} size={19} />,
      badgeBg: "#f5f3ff",
      badgeColor: "#4f46e5",
      themeColor: "#4f46e5",
      totalAmount: Math.round(
        Number(
          metricsReportData.sale_volume_new?.total !== undefined
            ? metricsReportData.sale_volume_new.total
            : metricsReportData.sale_volume,
        ) || 0,
      ),
    },
    {
      id: "collection",
      metricKey: "collection",
      newKey: "collection_new",
      title: "Collection",
      icon: <FaRupeeSign style={{ color: "#c026d3" }} size={18} />,
      badgeBg: "#fdf4ff",
      badgeColor: "#c026d3",
      themeColor: "#c026d3",
      totalAmount: Math.round(
        Number(
          metricsReportData.collection_new?.total !== undefined
            ? metricsReportData.collection_new.total
            : metricsReportData.collection,
        ) || 0,
      ),
    },
    {
      id: "pending_payment",
      metricKey: "pending_payment",
      newKey: "pending_payment_new",
      title: "Pending Payment",
      icon: <FiClock style={{ color: "#dc2626" }} size={19} />,
      badgeBg: "#fef2f2",
      badgeColor: "#dc2626",
      themeColor: "#dc2626",
      totalAmount: Math.round(
        Number(
          metricsReportData.pending_payment_new?.total !== undefined
            ? metricsReportData.pending_payment_new.total
            : metricsReportData.pending_payment,
        ) || 0,
      ),
    },
  ];

  // ---------------------------------------------------------------------------
  // PDF Export
  // ---------------------------------------------------------------------------
  const handleDownloadPDF = async () => {
    if (isLoading) {
      CommonMessage("warning", "Please wait for data to finish loading");
      return;
    }

    const toastKey = "accounts-summary-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Accounts Summary PDF...",
        key: toastKey,
        duration: 0,
      });

      // Small delay to allow state and DOM to mount export template
      await new Promise((resolve) => setTimeout(resolve, 80));
      if (document.fonts) await document.fonts.ready;

      if (!pdfExportRef.current) {
        throw new Error("Export container not ready");
      }

      const filename = `Accounts_Report_${getFormattedDateString(selectedDates[0], selectedDates[1])}.pdf`;
      const exported = await exportReportPagesToPdf({
        rootEl: pdfExportRef.current,
        filename,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Accounts Summary PDF (${curr}/${total})...`,
              key: toastKey,
              duration: 0,
            });
          }
        },
      });
      if (!exported) {
        throw new Error("No PDF pages generated");
      }

      message.destroy(toastKey);
      CommonMessage("success", "PDF downloaded successfully!");
    } catch (error) {
      message.destroy(toastKey);
      console.error("PDF Export Error:", error);
      CommonMessage("error", "Failed to generate PDF");
    } finally {
      setIsExporting(false);
    }
  };

  // ---------------------------------------------------------------------------
  // CSV Export
  // ---------------------------------------------------------------------------
  const handleDownloadCSV = () => {
    try {
      const rows = [];
      rows.push([
        "ACTE CRM — Accounts Analytics & Financial Operations Report",
      ]);
      rows.push([
        "Filter Period:",
        selectedDates?.[0]
          ? `${moment(selectedDates[0]).format("DD/MM/YYYY")} to ${moment(selectedDates[1]).format("DD/MM/YYYY")}`
          : "All Time",
      ]);
      rows.push(["Convenience Fees:", convenienceFeesType]);
      rows.push(["Generated At:", moment().format("YYYY-MM-DD HH:mm:ss")]);
      rows.push([]);

      // Executive KPI Overview Summary
      rows.push(["EXECUTIVE FINANCIAL KPI SUMMARY"]);
      rows.push([
        "Metric Name",
        "Raw Amount (₹)",
        "Formatted Amount",
        "Admission Count / Ratio",
        "Notes",
      ]);
      rows.push([
        "Total Collection",
        Math.round(Number(accountsAnalytics.totalCollection)),
        `₹${Math.round(Number(accountsAnalytics.totalCollection)).toLocaleString("en-IN")}`,
        `${accountsAnalytics.collectionRatio} of Sale Volume`,
        accountsAnalytics.isTargetAchieved
          ? "Target Achieved"
          : `Below Target (${accountsAnalytics.targetAchievementPercent}%)`,
      ]);
      rows.push([
        "New Payment Collection",
        Math.round(Number(accountsAnalytics.newPaymentCollection)),
        `₹${Math.round(Number(accountsAnalytics.newPaymentCollection)).toLocaleString("en-IN")}`,
        `${accountsAnalytics.newPaymentRatio} of Collection`,
        `Daily Avg: ₹${Math.round(Number(accountsAnalytics.newPaymentCollectionDailyAvg || 0)).toLocaleString("en-IN")}`,
      ]);
      rows.push([
        "Re-Payment Collection",
        Math.round(Number(accountsAnalytics.rePaymentCollection)),
        `₹${Math.round(Number(accountsAnalytics.rePaymentCollection)).toLocaleString("en-IN")}`,
        `${accountsAnalytics.rePaymentRatio} of Collection`,
        `Daily Avg: ₹${Math.round(Number(accountsAnalytics.rePaymentCollectionDailyAvg || 0)).toLocaleString("en-IN")}`,
      ]);
      rows.push([
        "Sale Volume",
        Math.round(Number(accountsAnalytics.saleVolume)),
        `₹${Math.round(Number(accountsAnalytics.saleVolume)).toLocaleString("en-IN")}`,
        `${Number(accountsAnalytics.admissionTotal || 0).toLocaleString("en-IN")} admissions`,
        `Avg: ₹${Math.round(Number(accountsAnalytics.saleVolumeAvgPerAdmission || 0)).toLocaleString("en-IN")} / admission`,
      ]);
      rows.push([
        "Course Fees",
        Math.round(Number(accountsAnalytics.courseFees)),
        `₹${Math.round(Number(accountsAnalytics.courseFees)).toLocaleString("en-IN")}`,
        `${accountsAnalytics.courseFeesPercent}% of Sale Volume`,
        `Daily Avg: ₹${Math.round(Number(accountsAnalytics.courseFeesDailyAvg || 0)).toLocaleString("en-IN")}`,
      ]);
      rows.push([
        "GST Amount (18%)",
        Math.round(Number(accountsAnalytics.gstAmount)),
        `₹${Math.round(Number(accountsAnalytics.gstAmount)).toLocaleString("en-IN")}`,
        `${accountsAnalytics.gstAmountPercent}% of Sale Volume`,
        `Daily Avg: ₹${Math.round(Number(accountsAnalytics.gstAmountDailyAvg || 0)).toLocaleString("en-IN")}`,
      ]);
      rows.push([
        "Collection",
        Math.round(Number(accountsAnalytics.collection)),
        `₹${Math.round(Number(accountsAnalytics.collection)).toLocaleString("en-IN")}`,
        `${accountsAnalytics.salesCollectionRatio} realized`,
        `Daily Avg: ₹${Math.round(Number(accountsAnalytics.collectionDailyAvg || 0)).toLocaleString("en-IN")}`,
      ]);
      rows.push([
        "Pending Payment",
        Math.round(Number(accountsAnalytics.pendingPayment)),
        `₹${Math.round(Number(accountsAnalytics.pendingPayment)).toLocaleString("en-IN")}`,
        `${accountsAnalytics.pendingRatio} pending`,
        `Daily Avg: ₹${Math.round(Number(accountsAnalytics.pendingPaymentDailyAvg || 0)).toLocaleString("en-IN")}`,
      ]);
      rows.push([]);

      // 1. Payment Verification & Audit Status
      rows.push(["1. PAYMENT VERIFICATION & AUDIT STATUS"]);
      rows.push([
        "Metric Name",
        "Raw Amount (₹)",
        "Formatted Amount",
        "Daily Average",
        "Status / Share",
      ]);
      rows.push([
        "Verified Payments",
        Math.round(Number(reportData.verified) || 0),
        `₹${Math.round(Number(reportData.verified)).toLocaleString("en-IN")}`,
        `₹${Math.round(Number(accountsAnalytics.verifiedDailyAvg)).toLocaleString("en-IN")} / day`,
        `${accountsAnalytics.verifiedPercent}% of Verified Pool`,
      ]);
      rows.push([
        "Need to Verify",
        Math.round(Number(reportData.need_to_verify) || 0),
        `₹${Math.round(Number(reportData.need_to_verify)).toLocaleString("en-IN")}`,
        `₹${Math.round(Number(accountsAnalytics.needToVerifyDailyAvg)).toLocaleString("en-IN")} / day`,
        `${accountsAnalytics.needToVerifyPercent}% Awaiting Review`,
      ]);
      rows.push([
        "Rejected Payments",
        Math.round(Number(reportData.rejected) || 0),
        `₹${Math.round(Number(reportData.rejected)).toLocaleString("en-IN")}`,
        `₹${Math.round(Number(accountsAnalytics.rejectedDailyAvg)).toLocaleString("en-IN")} / day`,
        `${accountsAnalytics.rejectedPercent}% Rejected`,
      ]);
      rows.push([]);

      // Loop through all 6 Accounts Regional & User Distribution Sections (2..7)
      ACCOUNTS_SECTIONS_CONFIG.forEach((sec, sIdx) => {
        const sectionNum = sIdx + 2;
        const sectionTitle = selectedRegionId
          ? `Branch-Wise ${sec.title} Summary & Regional Distribution`
          : `${sec.title} Summary & Regional Distribution`;

        rows.push([`${sectionNum}. ${sectionTitle.toUpperCase()}`]);

        const isSecSaleVolume = sec.metricKey === "sale_volume";
        if (isSecSaleVolume) {
          rows.push([
            "Metric Name",
            "Total Amount (₹)",
            "Formatted Amount",
            "Total Admissions",
            "Sale Volume Avg (₹)",
          ]);
          const totalVol = Math.round(
            Number(
              metricsReportData.sale_volume_new?.total !== undefined
                ? metricsReportData.sale_volume_new.total
                : accountsAnalytics.saleVolume,
            ) || 0,
          );
          const totalCust =
            Number(metricsReportData.admission_total) ||
            (
              metricsReportData.sale_volume_new?.user_customer_counts || []
            ).reduce(
              (sum, r) =>
                sum + (Number(r.total_customer_count || r.customer_count) || 0),
              0,
            );
          const avgVol =
            totalCust > 0 ? Math.round(Number(totalVol) / totalCust) : 0;
          rows.push([
            sec.title,
            Number(totalVol),
            `₹${Math.round(Number(totalVol)).toLocaleString("en-IN")}`,
            `${Number(totalCust).toLocaleString("en-IN")} admissions`,
            `₹${Math.round(Number(avgVol)).toLocaleString("en-IN")}`,
          ]);
        } else {
          rows.push([
            "Metric Name",
            "Total Amount (₹)",
            "Formatted Amount",
            "Share / Status",
          ]);
          const totalVal = Math.round(Number(sec.totalAmount) || 0);
          let shareStatus = "";
          if (sec.metricKey === "collection") {
            shareStatus = `${accountsAnalytics.salesCollectionRatio} realized`;
          } else if (sec.metricKey === "pending_payment") {
            shareStatus = `${accountsAnalytics.pendingRatio} pending`;
          } else if (sec.metricKey === "new_payment") {
            shareStatus = `${accountsAnalytics.newPaymentRatio} of collection`;
          } else if (sec.metricKey === "re_payment") {
            shareStatus = `${accountsAnalytics.rePaymentRatio} installments`;
          } else if (sec.metricKey === "total_collection") {
            shareStatus = `${accountsAnalytics.isTargetAchieved ? "Target Achieved" : "Below ₹3L/Day Target"} (${accountsAnalytics.targetAchievementPercent}% of ₹${Math.round(Number(accountsAnalytics.periodTarget)).toLocaleString("en-IN")})`;
          }
          rows.push([
            sec.title,
            Number(totalVal),
            `₹${Math.round(Number(totalVal)).toLocaleString("en-IN")}`,
            shareStatus,
          ]);
        }
        rows.push([]);

        // Detailed Regional Cards and Ranked Users
        const cards = buildRegionalCardsData(
          sec.metricKey,
          sec.totalAmount,
          sec.themeColor,
          sec.newKey,
        );

        if (isSecSaleVolume) {
          rows.push([
            "Division / Card",
            "Division Total (₹)",
            "Formatted Division Total",
            "Share / Rate",
            "Admission Count",
            "Sale Volume Avg (₹)",
            "User Rank",
            "Counsellor / User Name",
            "User Amount (₹)",
            "Formatted User Amount",
          ]);
          cards.forEach((card) => {
            if (!card.users || card.users.length === 0) {
              rows.push([
                card.title,
                Math.round(Number(card.totalAmount) || 0),
                card.totalFormatted,
                card.rateLabel,
                card.customerCount !== undefined
                  ? `${card.customerCount} admissions`
                  : "-",
                card.avgAmount !== undefined
                  ? `₹${Math.round(Number(card.avgAmount)).toLocaleString("en-IN")}`
                  : "-",
                "-",
                "No user records",
                0,
                "₹0",
              ]);
            } else {
              card.users.forEach((u, uIdx) => {
                rows.push([
                  card.title,
                  Math.round(Number(card.totalAmount) || 0),
                  card.totalFormatted,
                  card.rateLabel,
                  card.customerCount !== undefined
                    ? `${card.customerCount} admissions`
                    : "-",
                  card.avgAmount !== undefined
                    ? `₹${Math.round(Number(card.avgAmount)).toLocaleString("en-IN")}`
                    : "-",
                  uIdx + 1,
                  u.name,
                  Math.round(Number(u.count) || 0),
                  `₹${Math.round(Number(u.count)).toLocaleString("en-IN")}`,
                ]);
              });
            }
          });
        } else {
          rows.push([
            "Division / Card",
            "Division Total (₹)",
            "Formatted Division Total",
            "Share / Rate",
            "User Rank",
            "Counsellor / User Name",
            "User Amount (₹)",
            "Formatted User Amount",
          ]);
          cards.forEach((card) => {
            if (!card.users || card.users.length === 0) {
              rows.push([
                card.title,
                Math.round(Number(card.totalAmount) || 0),
                card.totalFormatted,
                card.rateLabel,
                "-",
                "No user records",
                0,
                "₹0",
              ]);
            } else {
              card.users.forEach((u, uIdx) => {
                rows.push([
                  card.title,
                  Math.round(Number(card.totalAmount) || 0),
                  card.totalFormatted,
                  card.rateLabel,
                  uIdx + 1,
                  u.name,
                  Math.round(Number(u.count) || 0),
                  `₹${Math.round(Number(u.count)).toLocaleString("en-IN")}`,
                ]);
              });
            }
          });
        }
        rows.push([]);
      });

      // 8. Payment Modes & Banks Attribution
      rows.push(["8. PAYMENT MODE & BANK BREAKDOWN - MODES"]);
      rows.push([
        "Payment Mode",
        "Raw Amount (₹)",
        "Formatted Amount",
        "Share (%)",
      ]);
      (accountsAnalytics.paymentModes || []).forEach((m) => {
        rows.push([
          m.name,
          m.amount,
          `₹${Number(m.amount).toLocaleString("en-IN")}`,
          `${m.share}%`,
        ]);
      });
      rows.push([]);

      rows.push(["8. PAYMENT MODE & BANK BREAKDOWN - BANKS"]);
      rows.push([
        "Bank / Sub-Channel",
        "Mode",
        "Raw Amount (₹)",
        "Formatted Amount",
        "Share (%)",
      ]);
      (accountsAnalytics.subPaymentBanks || []).forEach((b) => {
        rows.push([
          b.name,
          b.parent,
          b.amount,
          `₹${Number(b.amount).toLocaleString("en-IN")}`,
          `${b.share}%`,
        ]);
      });
      rows.push([]);

      const worksheet = XLSX.utils.aoa_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Accounts Report");

      const startDateStr = selectedDates?.[0]
        ? typeof selectedDates[0] === "string" && selectedDates[0].length === 10
          ? selectedDates[0]
          : moment(selectedDates[0]).format("YYYY-MM-DD")
        : "";
      const endDateStr = selectedDates?.[1]
        ? typeof selectedDates[1] === "string" && selectedDates[1].length === 10
          ? selectedDates[1]
          : moment(selectedDates[1]).format("YYYY-MM-DD")
        : "";
      const csvFileName =
        startDateStr && endDateStr
          ? `Accounts Report ${startDateStr} to ${endDateStr}.csv`
          : `Accounts Report.csv`;

      XLSX.writeFile(workbook, csvFileName);
      CommonMessage("success", "CSV downloaded successfully!");
    } catch (error) {
      console.error("CSV export error:", error);
      CommonMessage("error", "Failed to generate CSV. Please try again.");
    }
  };

  const downloadMenuItems = [
    {
      key: "pdf",
      label: (
        <div className="presales_export_menu_item">
          <div className="presales_export_icon_box presales_export_icon_pdf">
            <FiFileText />
          </div>
          <div className="presales_export_text_box">
            <span className="presales_export_title">Download as PDF</span>
            <span className="presales_export_desc">
              Formatted executive report
            </span>
          </div>
        </div>
      ),
      onClick: handleDownloadPDF,
    },
    { type: "divider" },
    {
      key: "csv",
      label: (
        <div className="presales_export_menu_item">
          <div className="presales_export_icon_box presales_export_icon_csv">
            <FiTable />
          </div>
          <div className="presales_export_text_box">
            <span className="presales_export_title">Download as CSV</span>
            <span className="presales_export_desc">
              Spreadsheet data export
            </span>
          </div>
        </div>
      ),
      onClick: handleDownloadCSV,
    },
  ];

  if (activeTab === "detailed") {
    return (
      <AccountsDetailsReport
        onBack={onBack}
        onSwitchTab={handleSwitchTab}
        summaryStartAndEndDate={selectedDates}
        roleIds={roleIds}
        initialConvenienceFees={convenienceFeesType}
        initialRegionId={selectedRegionId}
        initialBranchId={selectedBranchId}
        initialSelectedUsers={selectedUserId}
      />
    );
  }

  return (
    <div className="presales_report_wrapper">
      {/* ====================================================================
          1. Header Bar (Back button, Title, Subtitle, Download, Refresh)
          ==================================================================== */}
      <div className="presales_header_card" style={{ marginBottom: 14 }}>
        <div className="presales_header_left">
          {onBack && (
            <Tooltip placement="top" title="Back to Summary">
              <Button onClick={onBack} className="wcd-back-btn">
                <FiArrowLeft size={16} />
              </Button>
            </Tooltip>
          )}
          <div className="accounts_header_icon_box">
            <FaRupeeSign size={19} />
          </div>
          <div>
            <h1 className="presales_header_title">Accounts Report</h1>
            <p className="presales_header_subtitle">
              Financial performance, collections, pending payments, and payment
              verification tracking
            </p>
          </div>
        </div>

        {/* Right Header Actions */}
        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
          {/* Download Dropdown */}
          <Dropdown
            menu={{ items: downloadMenuItems }}
            trigger={["click"]}
            placement="bottomRight"
            disabled={isLoading || isExporting}
          >
            <Tooltip
              title={
                isExporting
                  ? "Generating Export..."
                  : "Export Report (PDF / CSV)"
              }
            >
              <button
                className={`presales_icon_button ${isExporting ? "is_exporting" : ""}`}
                aria-label="Export Data"
                disabled={isLoading || isExporting}
              >
                {isExporting ? (
                  <RedoOutlined spin style={{ color: "#7c3aed" }} />
                ) : (
                  <FiDownload />
                )}
              </button>
            </Tooltip>
          </Dropdown>

          {/* Refresh Button */}
          <Tooltip placement="top" title="Refresh">
            <Button
              className="newreports_refresh_button"
              onClick={handleRefresh}
              aria-label="Refresh Report"
            >
              <RedoOutlined
                className="refresh_icon"
                spin={isRefreshing || isLoading}
              />
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* ====================================================================
          Accounts Top-Level Tabs: Summary | Detailed
          ==================================================================== */}
      <div className="accounts_main_tabs_bar">
        <button
          type="button"
          className="accounts_main_tab_btn active"
          onClick={() => setActiveTab("summary")}
        >
          <FiBarChart2 size={15} />
          <span>Summary</span>
        </button>
        <button
          type="button"
          className="accounts_main_tab_btn"
          onClick={() => setActiveTab("detailed")}
        >
          <FiFileText size={15} />
          <span>Detailed</span>
        </button>
      </div>

      {/* ====================================================================
          2. Filters Row (Date Range, Region, Branch, User)
          ==================================================================== */}
      {(() => {
        const canFilterRegion = permissions.includes("Region-Wise Filtering");
        const canFilterBranch = permissions.includes("Branch-Wise Filtering");
        const canFilterUser = downlineUsers.length >= 2;
        return (
          <Row gutter={[12, 8]} style={{ marginTop: "0px" }}>
            <Col span={24}>
              <Row gutter={[12, 8]} align="middle">
                <Col flex="0 0 auto">
                  <div className="postsales_datetype_box">
                    <div className="postsales_datetype_toggle">
                      <button
                        type="button"
                        className={`postsales_toggle_btn ${convenienceFeesType === "Yes" ? "active" : ""}`}
                        onClick={() => handleConvenienceFeesChange("Yes")}
                      >
                        Include Conv.Fees
                      </button>
                      <button
                        type="button"
                        className={`postsales_toggle_btn ${convenienceFeesType === "No" ? "active" : ""}`}
                        onClick={() => handleConvenienceFeesChange("No")}
                      >
                        Exclude Conv.Fees
                      </button>
                    </div>
                  </div>
                </Col>
                {/* Date Picker */}
                <Col flex="1 1 240px" style={{ maxWidth: 290 }}>
                  <CommonMuiCustomDatePicker
                    label="Filter by Date"
                    width="100%"
                    value={selectedDates}
                    onDateChange={(dates) => {
                      setSelectedDates(dates);
                      fetchAccountsData({
                        startDate: dates?.[0],
                        endDate: dates?.[1],
                      });
                    }}
                  />
                </Col>

                {/* Region Select */}
                {canFilterRegion && (
                  <Col flex="1 1 150px" style={{ maxWidth: 195 }}>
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
                        prevSelectedUserIdRef.current = "[]";
                        selectedUserIdRef.current = [];
                        setSelectedUserId([]);
                        fetchAccountsUsersData({
                          regionId: value,
                          branchId: null,
                        });
                        if (value) {
                          getBranchesData(value);
                        } else {
                          setFilterBranchOptions([]);
                        }
                      }}
                      value={selectedRegionId}
                      disableClearable={isRegionDisabled ? true : false}
                      disabled={isRegionDisabled}
                    />
                  </Col>
                )}

                {/* Branch Select */}
                {canFilterBranch && (
                  <Col flex="1 1 150px" style={{ maxWidth: 195 }}>
                    <CommonSelectField
                      height="33px"
                      label="Select Branch"
                      labelMarginTop="0px"
                      labelFontSize="11px"
                      options={filterBranchOptions}
                      onChange={(e) => {
                        const value = e.target.value;
                        setSelectedBranchId(value);
                        prevSelectedUserIdRef.current = "[]";
                        selectedUserIdRef.current = [];
                        setSelectedUserId([]);
                        fetchAccountsUsersData({
                          regionId: selectedRegionId,
                          branchId: value,
                        });
                      }}
                      value={selectedBranchId}
                      disableClearable={false}
                      disabled={selectedRegionId == 3 ? true : false}
                    />
                  </Col>
                )}

                {/* User Select */}
                {canFilterUser && (
                  <Col flex="1 1 160px" style={{ maxWidth: 205 }}>
                    <CommonMultiSelectField
                      height="34px"
                      label="Select User"
                      labelMarginTop="1px"
                      labelFontSize="11px"
                      width="100%"
                      options={accountsUsers}
                      onChange={handleSelectUser}
                      onBlur={handleSelectUserBlur}
                      value={selectedUserId}
                    />
                  </Col>
                )}
              </Row>
            </Col>
          </Row>
        );
      })()}

      <Divider className="customer_statusupdate_divider" />

      {/* ====================================================================
          3. Live Content or Skeleton Loader
          ==================================================================== */}
      {isLoading ? (
        <AccountsReportSkeleton />
      ) : (
        <div ref={reportContentRef} className="presales_printable_content">
          {/* ====================================================================
              Accounts Analytics & Regional Distribution Sections (6 Metrics)
              1. Sale Volume Summary & Regional Distribution
              2. Collection Summary & Regional Distribution
          {/* ----------------------------------------------------------------
              1. Payment Verification & Audit Status (3 Cards)
              ---------------------------------------------------------------- */}
          <div className="presales_section_header" style={{ marginTop: 6 }}>
            <h2 className="presales_section_title">
              <HiOutlineShieldCheck style={{ color: "#7c3aed" }} size={20} />{" "}
              Payment Verification & Audit Status
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#f5f3ff", color: "#7c3aed" }}
            >
              Verified, Need to Verify & Rejected Collections
            </span>
          </div>

          <Row gutter={[16, 16]}>
            {/* Card 1: Verified Payments */}
            <Col xs={24} sm={12} md={8} lg={8} xl={8}>
              <div className="presales_stat_card presales_theme_emerald">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Verified Payments</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669", marginTop: 4 }}
                      title={`₹${Math.round(Number(reportData.verified)).toLocaleString("en-IN")}`}
                    >
                      ₹
                      {Math.round(Number(reportData.verified)).toLocaleString(
                        "en-IN",
                      )}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiCheckCircle size={20} />
                  </div>
                </div>

                {/* Percentage of Verification Pool */}
                <div style={{ marginBottom: 4 }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "2px 8px",
                      borderRadius: 12,
                      fontSize: "11px",
                      fontWeight: 600,
                      background: "#ecfdf5",
                      color: "#059669",
                      border: "1px solid #a7f3d0",
                    }}
                  >
                    <FiCheckCircle size={11} />
                    {accountsAnalytics.verifiedPercent}% Verified & Approved
                  </span>
                </div>

                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiCheckCircle size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      ₹
                      {Math.round(
                        Number(accountsAnalytics.verifiedDailyAvg || 0),
                      ).toLocaleString("en-IN")}
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title="Approved transactions"
                  >
                    approved & reconciled
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 2: Need to Verify */}
            <Col xs={24} sm={12} md={8} lg={8} xl={8}>
              <div className="presales_stat_card presales_theme_violet">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Need to Verify</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#7c3aed", marginTop: 4 }}
                      title={`₹${Math.round(Number(reportData.need_to_verify)).toLocaleString("en-IN")}`}
                    >
                      ₹
                      {Math.round(
                        Number(reportData.need_to_verify),
                      ).toLocaleString("en-IN")}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <HiOutlineShieldCheck size={20} />
                  </div>
                </div>

                {/* Percentage of Need to Verify Amount */}
                <div style={{ marginBottom: 4 }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "2px 8px",
                      borderRadius: 12,
                      fontSize: "11px",
                      fontWeight: 600,
                      background: "#f5f3ff",
                      color: "#7c3aed",
                      border: "1px solid #ddd6fe",
                    }}
                  >
                    <FiClock size={11} />
                    {accountsAnalytics.needToVerifyPercent}% Awaiting Review
                  </span>
                </div>

                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <HiOutlineSparkles size={13} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      ₹
                      {Math.round(
                        Number(accountsAnalytics.needToVerifyDailyAvg || 0),
                      ).toLocaleString("en-IN")}
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title="Awaiting verification"
                  >
                    pending verification
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 3: Rejected Payments */}
            <Col xs={24} sm={12} md={8} lg={8} xl={8}>
              <div className="presales_stat_card presales_theme_rose">
                <div className="presales_card_top" style={{ marginBottom: 8 }}>
                  <div>
                    <p className="presales_stat_label">Rejected Payments</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#e11d48", marginTop: 4 }}
                      title={`₹${Math.round(Number(reportData.rejected)).toLocaleString("en-IN")}`}
                    >
                      ₹
                      {Math.round(Number(reportData.rejected)).toLocaleString(
                        "en-IN",
                      )}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiAlertOctagon size={20} />
                  </div>
                </div>

                {/* Percentage of Rejected Amount */}
                <div style={{ marginBottom: 4 }}>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      padding: "2px 8px",
                      borderRadius: 12,
                      fontSize: "11px",
                      fontWeight: 600,
                      background: "#fff1f2",
                      color: "#e11d48",
                      border: "1px solid #fecdd3",
                    }}
                  >
                    <FiAlertOctagon size={11} />
                    {accountsAnalytics.rejectedPercent}% Rejected
                  </span>
                </div>

                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiAlertOctagon size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      ₹
                      {Math.round(
                        Number(accountsAnalytics.rejectedDailyAvg || 0),
                      ).toLocaleString("en-IN")}
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title="Verification rejected"
                  >
                    declined / action required
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* ====================================================================
              2–7. Regional & Branch Distribution Breakdown Sections:
              2. Total Collection Summary & Regional Distribution
              3. New Payment Collection Summary & Regional Distribution
              4. Re-Payment Collection Summary & Regional Distribution
              5. Sale Volume Summary & Regional Distribution
              6. Collection Summary & Regional Distribution
              7. Pending Payment Summary & Regional Distribution
              ==================================================================== */}
          {ACCOUNTS_SECTIONS_CONFIG.map((sec) => {
            const isSelectedRegHub =
              selectedRegionId == 3 ||
              String(selectedRegionId).toLowerCase() === "hub";
            const isSingleUserScope =
              !hasAllRegionsPermission &&
              selectedUserId.length === 0 &&
              (accountsUsers?.length > 0
                ? accountsUsers.length
                : downlineUsers?.length || 0) <= 1;
            const sectionTitle = !hasAllRegionsPermission
              ? isSingleUserScope
                ? `${sec.title} Summary & Peer Standing`
                : isSelectedRegHub
                  ? `${sec.title} Summary & Regional Distribution`
                  : `Branch-Wise ${sec.title} Summary`
              : selectedBranchId && !isSelectedRegHub
                ? `${sec.title} Summary`
                : selectedRegionId
                  ? isSelectedRegHub
                    ? `${sec.title} Summary & Regional Distribution`
                    : `Branch-Wise ${sec.title} Summary`
                  : `${sec.title} Summary & Regional Distribution`;
            const badgeText = !hasAllRegionsPermission
              ? isSingleUserScope
                ? isSelectedRegHub
                  ? "Region Peer Ranking"
                  : "Region & Branch Peers"
                : "Region & Branch Divisions"
              : selectedBranchId && !isSelectedRegHub
                ? "Region & Branch Divisions"
                : selectedRegionId
                  ? isSelectedRegHub
                    ? "Overall & Regional Divisions"
                    : "Overall & Branch Divisions"
                  : "Overall & Regional Divisions";
            const cards = buildRegionalCardsData(
              sec.metricKey,
              sec.totalAmount,
              sec.themeColor,
              sec.newKey,
            );

            return (
              <AccountsRegionalSection
                key={sec.id}
                title={sectionTitle}
                icon={sec.icon}
                badgeText={badgeText}
                badgeStyle={{ background: sec.badgeBg, color: sec.badgeColor }}
                cards={cards}
                themeColor={sec.themeColor}
                marginTop={28}
                highlightUserId={
                  !hasAllRegionsPermission ? roleRegionConfig.viewUserId : ""
                }
              />
            );
          })}

          {/* ----------------------------------------------------------------
              SECTION 4: Payment Mode & Bank Breakdown (Last Section)
              (Matches AdmissionReport "Acquisition Channel Attribution" UI)
              ---------------------------------------------------------------- */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <FiLayers style={{ color: "#6366f1" }} size={17} /> Payment Mode &
              Bank Breakdown
            </h2>
            <span className="presales_section_title_badge">
              Mode & Bank Settlement Analytics
            </span>
          </div>

          <Row gutter={[16, 16]}>
            {/* Left Panel: Payment Modes */}
            <Col xs={24} lg={12}>
              <div className="presales_panel_card">
                <div className="presales_panel_header">
                  <div className="presales_panel_title_box">
                    <div
                      className="presales_panel_title_icon"
                      style={{ background: "#eef2ff", color: "#4f46e5" }}
                    >
                      <FiCreditCard />
                    </div>
                    <div>
                      <h4 className="presales_panel_title">Payment Modes</h4>
                      <p className="presales_panel_subtitle">
                        Distribution across collection payment modes
                      </p>
                    </div>
                  </div>
                  <span className="presales_panel_total_badge">
                    {accountsAnalytics.activePaymentModesCount} /{" "}
                    {accountsAnalytics.paymentModes.length} Active
                  </span>
                </div>

                <div className="presales_panel_body">
                  {accountsAnalytics.paymentModes.map((mode) => (
                    <div key={mode.key} className="presales_source_item">
                      <div className="presales_source_meta">
                        <span className="presales_source_name">
                          <span
                            className="presales_source_dot"
                            style={{ backgroundColor: mode.color }}
                          />
                          {mode.name}
                        </span>
                        <div className="presales_source_stats">
                          <span
                            className="presales_source_count"
                            style={{
                              color: mode.amount > 0 ? "#0f172a" : "#94a3b8",
                            }}
                          >
                            ₹{Number(mode.amount).toLocaleString("en-IN")}
                          </span>
                          <span className="presales_source_pct">
                            {mode.share}%
                          </span>
                        </div>
                      </div>
                      <div className="presales_source_bar_bg">
                        <div
                          className="presales_source_bar_fill"
                          style={{
                            width: `${mode.share}%`,
                            backgroundColor: mode.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Col>

            {/* Right Panel: Sub-Payment Banks */}
            <Col xs={24} lg={12}>
              <div className="presales_panel_card">
                <div className="presales_panel_header">
                  <div className="presales_panel_title_box">
                    <div
                      className="presales_panel_title_icon"
                      style={{ background: "#f0fdf4", color: "#059669" }}
                    >
                      <LuLandmark />
                    </div>
                    <div>
                      <h4 className="presales_panel_title">Payment Banks</h4>
                      <p className="presales_panel_subtitle">
                        Bank & sub-channel wise payment settlement split
                      </p>
                    </div>
                  </div>
                  <span
                    className="presales_panel_total_badge"
                    style={{
                      background: "#ecfdf5",
                      color: "#059669",
                      borderColor: "#a7f3d0",
                    }}
                  >
                    {accountsAnalytics.activeSubBanksCount} /{" "}
                    {accountsAnalytics.subPaymentBanks.length} Active
                  </span>
                </div>

                <div className="presales_panel_body">
                  <div className="presales_subsource_grid">
                    {accountsAnalytics.subPaymentBanks.map((bank) => (
                      <div key={bank.key} className="presales_subsource_row">
                        <div className="presales_subsource_name_box">
                          <span>{bank.name}</span>
                          <span className="presales_subsource_parent_tag">
                            {bank.parent}
                          </span>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <span
                            style={{
                              fontSize: "11px",
                              fontWeight: 600,
                              color: bank.amount > 0 ? "#64748b" : "#94a3b8",
                            }}
                          >
                            {bank.share}%
                          </span>
                          <span
                            className="presales_subsource_count_pill"
                            style={
                              bank.amount > 0
                                ? undefined
                                : {
                                    color: "#94a3b8",
                                    background: "#f8fafc",
                                    borderColor: "#e2e8f0",
                                  }
                            }
                          >
                            ₹{Number(bank.amount).toLocaleString("en-IN")}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </div>
      )}

      {/* Dedicated Off-Screen High-Resolution PDF Export Container */}
      <div
        ref={pdfExportRef}
        style={{
          position: "fixed",
          left: "-99999px",
          top: 0,
          width: 800,
          background: "#ffffff",
          zIndex: -1,
          pointerEvents: "none",
          fontFamily:
            "'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        }}
      >
        {isExporting && (
          <AccountsPdfExportTemplate
            reportData={metricsReportData}
            verificationReportData={reportData}
            accountsAnalytics={accountsAnalytics}
            selectedDates={selectedDates}
            convenienceFeesType={convenienceFeesType}
            selectedRegionId={selectedRegionId}
            selectedBranchId={selectedBranchId}
            regionOptions={regionOptions}
            filterBranchOptions={filterBranchOptions}
            ACCOUNTS_SECTIONS_CONFIG={ACCOUNTS_SECTIONS_CONFIG}
            buildRegionalCardsData={buildRegionalCardsData}
          />
        )}
      </div>
    </div>
  );
}
