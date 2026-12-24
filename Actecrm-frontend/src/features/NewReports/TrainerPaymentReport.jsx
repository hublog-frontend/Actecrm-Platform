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
  Progress,
  Tag,
  message,
} from "antd";
import { RedoOutlined } from "@ant-design/icons";
import CommonMuiCustomDatePicker from "../Common/CommonMuiCustomDatePicker";
import { getBranches, getTrainerReportsCounts } from "../ApiService/action";
import { exportReportPagesToPdf } from "./pdfExportHelper";
import * as XLSX from "xlsx";
import {
  FiArrowLeft,
  FiDownload,
  FiFileText,
  FiTable,
  FiTrendingUp,
  FiClock,
  FiAlertCircle,
  FiCheckCircle,
  FiSend,
  FiAlertTriangle,
  FiUsers,
  FiArrowRight,
  FiCalendar,
  FiChevronUp,
  FiChevronDown,
  FiBarChart2,
} from "react-icons/fi";
import TrainerPaymentDetailsReport from "./TrainerPaymentDetailsReport";
import { FaRupeeSign, FaMoneyBillWave } from "react-icons/fa";
import {
  HiOutlineClipboardDocumentCheck,
  HiOutlineSparkles,
  HiOutlineAcademicCap,
  HiOutlineShieldCheck,
  HiOutlineTrophy,
} from "react-icons/hi2";
import { TbReportAnalytics, TbTargetArrow } from "react-icons/tb";
import {
  getThisMonthDateRange,
  getFormattedDateString,
  formatIndianNumber,
} from "../Common/Validation";
import { CommonMessage } from "../Common/CommonMessage";
import CommonSelectField from "../Common/CommonSelectField";
import moment from "moment";
import { useSelector } from "react-redux";

/**
 * Dedicated Off-Screen High-Resolution Table-Based PDF Template
 * Matches AdmissionReport.jsx / AccountsReport.jsx A4 portrait layout
 */
function TrainerPaymentPdfExportTemplate({
  analytics,
  reportCounts = {},
  selectedDates,
  selectedRegionId,
  selectedBranchId,
  regionOptions = [],
  filterBranchOptions = [],
}) {
  const formatINR = (val) => {
    const num = Math.round(Number(val) || 0);
    return `₹${num.toLocaleString("en-IN")}`;
  };

  const formatCount = (val) => {
    const num = Math.round(Number(val) || 0);
    return num.toLocaleString("en-IN");
  };

  const stripEmoji = (text) =>
    String(text || "")
      .replace(/[^\x20-\x7E]/g, "")
      .trim();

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

  const normalizeFilterId = (val) => {
    if (val === null || val === undefined) return "";
    const trimmed = String(val).trim();
    return trimmed && trimmed.toLowerCase() !== "all" ? trimmed : "";
  };
  const activeRegionVal = normalizeFilterId(selectedRegionId);
  const activeBranchVal = normalizeFilterId(selectedBranchId);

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
  const pdfRegionLabel = activeRegionVal
    ? matchedRegionObj?.name ||
      matchedRegionObj?.region_name ||
      matchedRegionObj?.label ||
      matchedRegionObj?.region ||
      (activeRegionVal == "3" ? "Hub" : `Region ${activeRegionVal}`)
    : "All";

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
  const pdfBranchLabel = activeBranchVal
    ? matchedBranchObj?.name ||
      matchedBranchObj?.branch_name ||
      matchedBranchObj?.label ||
      `Branch ${activeBranchVal}`
    : "All";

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
    isHero = false,
  ) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottom: `2px solid ${accentColor}`,
        paddingBottom: isHero ? 9 : 7,
        marginBottom: 12,
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: isHero ? 10 : 9 }}
      >
        <img
          src="/crm.png"
          alt="ACTE CRM"
          style={{
            width: isHero ? 36 : 28,
            height: isHero ? 36 : 28,
            objectFit: "contain",
            flexShrink: 0,
          }}
        />
        <div>
          <div
            style={{
              fontSize: isHero ? 9 : 8.5,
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
              fontSize: isHero ? 17 : 15,
              fontWeight: 800,
              color: accentColor === "#0f172a" ? "#0f172a" : "#1e1b4b",
            }}
          >
            {title}
          </h2>
          {subtitle && (
            <div
              style={{
                fontSize: isHero ? 10.5 : 9.5,
                color: "#64748b",
                marginTop: 1,
              }}
            >
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <div
        style={{
          textAlign: "right",
          fontSize: isHero ? 10.5 : 9.5,
          color: "#475569",
          lineHeight: 1.4,
        }}
      >
        <div style={{ fontWeight: 700, color: "#4f46e5" }}>
          {dateRangeDisplay}
        </div>
        <div style={{ fontSize: 10, color: "#64748b", marginTop: "2px" }}>
          Region: {pdfRegionLabel} &bull; Branch: {pdfBranchLabel}
        </div>
        <div style={{ fontSize: 9.5, color: "#64748b", marginTop: "1px" }}>
          Generated: {moment().format("DD MMM YYYY, hh:mm A")}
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
      <span>ACTE CRM Trainer Payments Summary Report</span>
      <span>
        Page {pageNum} of {totalPages}
      </span>
    </div>
  );

  const pagesList = [];

  // ---------------------------------------------------------------------------
  // PAGE 1: Executive Overview (4 KPI Cards + Executive Summary & Paid-Date Tables)
  // ---------------------------------------------------------------------------
  const executiveSummaryRows = [
    {
      label: "Total Payout Claimed",
      count: `${formatCount(analytics.totalClaimsCount)} claims`,
      amount: formatINR(analytics.totalPayoutClaimed),
      share: "100.0%",
      detail: `Avg ${formatINR(analytics.claimedAvg)}/claim • ${formatINR(analytics.claimedDailyAvg)}/day`,
      color: "#4f46e5",
    },
    {
      label: "Total Disbursed (Paid)",
      count: `${formatCount(analytics.paidCount)} payouts`,
      amount: formatINR(analytics.totalDisbursed),
      share: `${analytics.payoutRealizationRate}% Realized`,
      detail: `${analytics.paidCountRate}% claims paid • ${formatINR(analytics.disbursedDailyAvg)}/day`,
      color: "#059669",
    },
    {
      label: "Balance / Pending Payout",
      count: `${formatCount(analytics.balanceCount)} pending`,
      amount: formatINR(analytics.balanceAmount),
      share: `${analytics.balanceCountRate}% Pending`,
      detail: `Daily avg ${formatINR(analytics.balanceDailyAvg)}/day`,
      color: "#dc2626",
    },
    {
      label: "Ready to Pay (Finance)",
      count: `${formatCount(analytics.readyToPayCount)} of ${formatCount(analytics.balanceCount)}`,
      amount: formatINR(analytics.readyToPayAmount),
      share: `${analytics.balanceShareReadyToPay}% of Bal.`,
      detail: `Daily avg ${formatINR(analytics.readyToPayDailyAvg)}/day`,
      color: "#0284c7",
    },
    {
      label: "Unapproved Claims (Requested)",
      count: `${formatCount(analytics.requestedCount)} of ${formatCount(analytics.balanceCount)}`,
      amount: formatINR(analytics.claimedAmount),
      share: `${analytics.balanceShareClaimed}% of Bal.`,
      detail: `Daily avg ${formatINR(analytics.awaitingApprovalDailyAvg)}/day`,
      color: "#7c3aed",
    },
    {
      label: "Unclaimed Links Sent",
      count: `${formatCount(analytics.linkSentCount)} of ${formatCount(analytics.balanceCount)}`,
      amount: formatINR(analytics.linkSentAmount),
      share: `${analytics.balanceShareUnclaimed}% of Bal.`,
      detail: `Daily avg ${formatINR(analytics.linkSentDailyAvg)}/day`,
      color: "#d97706",
    },
    {
      label: "Trainers Reach (Bill-Raised)",
      count: `${formatCount(analytics.trainersPaidCount)} Paid / ${formatCount(analytics.notPaidTotalTrainerCount)} Pending`,
      amount: `${formatCount(analytics.totalTrainersCount)} Trainers`,
      share: `${analytics.paidTrainerRate}% Paid`,
      detail: `Avg ${analytics.paidTrainersDailyAvg} trainers / day`,
      color: "#0284c7",
    },
    {
      label: "Customers Reach (Bill-Raised)",
      count: `${formatCount(analytics.customersPaidCount)} Paid / ${formatCount(analytics.notPaidTotalCustomerCount)} Pending`,
      amount: `${formatCount(analytics.totalCustomersCount)} Customers`,
      share: `${analytics.paidCustomerRate}% Paid`,
      detail: `Avg ${analytics.paidCustomersDailyAvg} customers / day`,
      color: "#7c3aed",
    },
  ];

  const paidDateReachRows = [
    {
      label: "Trainers Paid (Paid Date)",
      value: formatCount(analytics.disbursementPaidTrinerCount),
      benchmark: "Actual Paid Date",
      note: "Unique trainers paid within selected paid date range",
      color: "#0284c7",
    },
    {
      label: "Customers Paid (Paid Date)",
      value: formatCount(analytics.disbursementPaidCustomerCount),
      benchmark: "Actual Paid Date",
      note: "Unique learners covered by paid transactions in range",
      color: "#7c3aed",
    },
    {
      label: "Amount Distributed (Paid Date)",
      value: formatINR(analytics.amountDistributed),
      benchmark: `${formatINR(analytics.amountDistributedDailyAvg)} / day`,
      note: "Actual trainer disbursements released within paid date range",
      color: "#059669",
    },
    {
      label: "Average Payout TAT & SLA",
      value: `${analytics.averageDaysTaken || 0} days`,
      benchmark: `${analytics.onTimeRate || 0}% On-Time`,
      note: "SLA Targets: Online 14 Days / Classroom 5 Days",
      color: "#4f46e5",
    },
  ];

  pagesList.push(
    <div key="tp-pdf-overview" className="accounts_pdf_page" style={PAGE_STYLE}>
      <div>
        {renderPageHeader(
          "TRAINER PAYMENTS SUMMARY REPORT",
          "Executive Payout Liability, Beneficiary Reach & Compliance Summary",
          "#4f46e5",
          true,
        )}

        {/* 4 KPI Cards */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 6,
            marginBottom: 14,
          }}
        >
          {[
            {
              label: "TOTAL PAYOUT CLAIMED",
              val: formatINR(analytics.totalPayoutClaimed),
              sub: `${formatCount(analytics.totalClaimsCount)} Claims`,
              color: "#4f46e5",
              bg: "#f5f3ff",
            },
            {
              label: "TOTAL DISBURSED (PAID)",
              val: formatINR(analytics.totalDisbursed),
              sub: `${analytics.paidCountRate}% Paid • ${formatCount(analytics.paidCount)} Payouts`,
              color: "#059669",
              bg: "#ecfdf5",
            },
            {
              label: "BALANCE / PENDING PAYOUT",
              val: formatINR(analytics.balanceAmount),
              sub: `${analytics.balanceCountRate}% Pending • ${formatCount(analytics.balanceCount)} Claims`,
              color: "#dc2626",
              bg: "#fef2f2",
            },
            {
              label: "PAID-DATE DISTRIBUTED",
              val: formatINR(analytics.amountDistributed),
              sub: `${formatCount(analytics.disbursementPaidTrinerCount)} Trainers • ${formatCount(analytics.disbursementPaidCustomerCount)} Cust`,
              color: "#0284c7",
              bg: "#f0f9ff",
            },
          ].map((k) => (
            <div
              key={k.label}
              style={{
                background: k.bg,
                padding: "7px 9px",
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
                  fontSize: 12.5,
                  fontWeight: 800,
                  color: k.color,
                  marginTop: 2,
                  whiteSpace: "nowrap",
                }}
              >
                {k.val}
              </div>
              <div style={{ fontSize: 7.5, color: "#64748b", marginTop: 1 }}>
                {k.sub}
              </div>
            </div>
          ))}
        </div>

        {/* Table 1: Executive Payout & Beneficiary Summary */}
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          1. Executive Payout & Beneficiary Reach Summary (Bill-Raised Date)
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
            tableLayout: "fixed",
            marginBottom: 18,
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
                Amount / Total
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "21%",
                }}
              >
                Count / Status Split
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "13%",
                }}
              >
                Share / Rate
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "24%" }}
              >
                Daily Avg & Notes
              </th>
            </tr>
          </thead>
          <tbody>
            {executiveSummaryRows.map((row, idx) => (
              <tr
                key={row.label}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "6px 6px", fontWeight: 700 }}>
                  {row.label}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "right",
                    color: row.color,
                    fontWeight: 700,
                  }}
                >
                  {row.amount}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "center",
                    color: "#334155",
                    fontWeight: 600,
                  }}
                >
                  {row.count}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "center",
                    color: "#475569",
                    fontWeight: 600,
                  }}
                >
                  {row.share}
                </td>
                <td style={{ padding: "6px 6px", color: "#475569" }}>
                  {row.detail}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Table 2: Disbursement Reach & Turnaround (Paid Date) */}
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: "#1e1b4b",
            marginBottom: 6,
          }}
        >
          2. Disbursement Reach & Turnaround Performance (Paid-Date Activity)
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
                style={{ padding: "6px 6px", textAlign: "left", width: "28%" }}
              >
                Disbursement Metric
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Value / Count
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "20%",
                }}
              >
                Daily Avg / SLA
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "36%" }}
              >
                Benchmark & Coverage Description
              </th>
            </tr>
          </thead>
          <tbody>
            {paidDateReachRows.map((row, idx) => (
              <tr
                key={row.label}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "6px 6px", fontWeight: 700 }}>
                  {row.label}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "right",
                    color: row.color,
                    fontWeight: 700,
                  }}
                >
                  {row.value}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "center",
                    color: "#334155",
                    fontWeight: 600,
                  }}
                >
                  {row.benchmark}
                </td>
                <td style={{ padding: "6px 6px", color: "#475569" }}>
                  {row.note}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>,
  );

  // ---------------------------------------------------------------------------
  // PAGE 2: Payment Claim Lifecycle Funnel + Commercial & Training Mode Split
  // ---------------------------------------------------------------------------
  const funnelRows = [
    {
      stage: "1. Link Sent (Unclaimed)",
      count: analytics.linkSentCount,
      amount: analytics.linkSentAmount,
      rate:
        analytics.totalClaimsCount > 0
          ? `${((analytics.linkSentCount / analytics.totalClaimsCount) * 100).toFixed(1)}% of Total`
          : "0.0%",
      notes: "Payout links generated awaiting trainer submission",
      color: "#64748b",
    },
    {
      stage: "2. Links Dispatched",
      count: analytics.linksDispatchedCount,
      amount: analytics.linksDispatchedAmount,
      rate: "100.0% Base",
      notes: "Total active payout links dispatched across cohort",
      color: "#0284c7",
    },
    {
      stage: "3. Claims Submitted",
      count: analytics.claimSubmittedCount,
      amount: analytics.claimSubmittedAmount,
      rate:
        analytics.linksDispatchedCount > 0
          ? `${((analytics.claimSubmittedCount / analytics.linksDispatchedCount) * 100).toFixed(1)}% Conv.`
          : "0.0%",
      notes: "Claims submitted and awaiting approval / finance release",
      color: "#d97706",
    },
    {
      stage: "4. Approved Claims (Finance Queue)",
      count: analytics.approvedClaimsCount,
      amount: analytics.approvedClaimsAmount,
      rate:
        analytics.linksDispatchedCount > 0
          ? `${((analytics.approvedClaimsCount / analytics.linksDispatchedCount) * 100).toFixed(1)}% Conv.`
          : "0.0%",
      notes: "Coordinator-verified claims approved for payout",
      color: "#7c3aed",
    },
    {
      stage: "5. Disbursed (Paid)",
      count: analytics.paidCount,
      amount: analytics.totalDisbursed,
      rate: `${analytics.payoutRealizationRate}% Realized`,
      notes: "Completed trainer payouts settled in selected cohort",
      color: "#059669",
    },
  ];

  const totalCommercialMode =
    (analytics.payPerHeadAmount || 0) + (analytics.batchAmount || 0);
  const totalDeliveryMode =
    (analytics.onlineAmount || 0) + (analytics.classroomAmount || 0);

  const splitRows = [
    {
      name: "Pay Per Head (PPH)",
      category: "Commercial Model",
      countLabel: `${formatCount(analytics.payPerHeadCount)} claims`,
      amount: analytics.payPerHeadAmount,
      share:
        totalCommercialMode > 0
          ? `${((analytics.payPerHeadAmount / totalCommercialMode) * 100).toFixed(1)}%`
          : "0.0%",
      benchmark:
        analytics.payPerHeadCount > 0
          ? `${formatINR(analytics.payPerHeadAmount / analytics.payPerHeadCount)} avg / claim`
          : "₹0 avg",
      color: "#0284c7",
    },
    {
      name: "Batch Model",
      category: "Commercial Model",
      countLabel: `${formatCount(analytics.batchCount)} batches`,
      amount: analytics.batchAmount,
      share:
        totalCommercialMode > 0
          ? `${((analytics.batchAmount / totalCommercialMode) * 100).toFixed(1)}%`
          : "0.0%",
      benchmark:
        analytics.batchCount > 0
          ? `${formatINR(analytics.batchAmount / analytics.batchCount)} avg / batch`
          : "₹0 avg",
      color: "#7c3aed",
    },
    {
      name: "Online Training",
      category: "Delivery Mode",
      countLabel: `${formatCount(analytics.onlineCount)} learners`,
      amount: analytics.onlineAmount,
      share:
        totalDeliveryMode > 0
          ? `${((analytics.onlineAmount / totalDeliveryMode) * 100).toFixed(1)}%`
          : "0.0%",
      benchmark: "14 Days SLA Target",
      color: "#0284c7",
    },
    {
      name: "Classroom Training",
      category: "Delivery Mode",
      countLabel: `${formatCount(analytics.classroomCount)} learners`,
      amount: analytics.classroomAmount,
      share:
        totalDeliveryMode > 0
          ? `${((analytics.classroomAmount / totalDeliveryMode) * 100).toFixed(1)}%`
          : "0.0%",
      benchmark: "5 Days SLA Target",
      color: "#d97706",
    },
  ];

  pagesList.push(
    <div key="tp-pdf-pipeline" className="accounts_pdf_page" style={PAGE_STYLE}>
      <div>
        {renderPageHeader(
          "2. CLAIM LIFECYCLE & DELIVERY SPLIT",
          "5-Stage Disbursement Pipeline, Commercial Frameworks & Training Modes",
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
          Payment Claim & Disbursement Lifecycle (Funnel Milestones)
        </div>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: 9,
            tableLayout: "fixed",
            marginBottom: 18,
          }}
        >
          <thead>
            <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "26%" }}
              >
                Lifecycle Stage
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "12%" }}
              >
                Claims
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Amount (₹)
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "16%",
                }}
              >
                Conversion / Share
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "30%" }}
              >
                Stage Summary
              </th>
            </tr>
          </thead>
          <tbody>
            {funnelRows.map((row, idx) => (
              <tr
                key={row.stage}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "6px 6px", fontWeight: 700 }}>
                  {row.stage}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: "#334155",
                  }}
                >
                  {formatCount(row.count)}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: row.color,
                  }}
                >
                  {formatINR(row.amount)}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "center",
                    fontWeight: 600,
                    color: "#475569",
                  }}
                >
                  {row.rate}
                </td>
                <td style={{ padding: "6px 6px", color: "#475569" }}>
                  {row.notes}
                </td>
              </tr>
            ))}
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
          Commercial Model & Training Delivery Split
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
                style={{ padding: "6px 6px", textAlign: "left", width: "24%" }}
              >
                Model / Delivery Mode
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "18%" }}
              >
                Category
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "16%",
                }}
              >
                Volume
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "right", width: "16%" }}
              >
                Total Amount
              </th>
              <th
                style={{
                  padding: "6px 6px",
                  textAlign: "center",
                  width: "10%",
                }}
              >
                Share %
              </th>
              <th
                style={{ padding: "6px 6px", textAlign: "left", width: "16%" }}
              >
                Avg / SLA
              </th>
            </tr>
          </thead>
          <tbody>
            {splitRows.map((row, idx) => (
              <tr
                key={row.name}
                style={{
                  background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                  borderBottom: "1px solid #e2e8f0",
                }}
              >
                <td style={{ padding: "6px 6px", fontWeight: 700 }}>
                  {row.name}
                </td>
                <td style={{ padding: "6px 6px", color: "#475569" }}>
                  {row.category}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "center",
                    fontWeight: 600,
                  }}
                >
                  {row.countLabel}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "right",
                    fontWeight: 700,
                    color: row.color,
                  }}
                >
                  {formatINR(row.amount)}
                </td>
                <td
                  style={{
                    padding: "6px 6px",
                    textAlign: "center",
                    fontWeight: 600,
                  }}
                >
                  {row.share}
                </td>
                <td style={{ padding: "6px 6px", color: "#475569" }}>
                  {row.benchmark}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>,
  );

  // ---------------------------------------------------------------------------
  // SECTION 3: TOP BEST-SELLING COURSES (Filtered + Company-Wide Top 10)
  // ---------------------------------------------------------------------------
  const mapCoursesList = (rawArr = [], limit = null) => {
    const sorted = [...(Array.isArray(rawArr) ? rawArr : [])].sort(
      (a, b) =>
        (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0) ||
        (Number(b.customer_count) || 0) - (Number(a.customer_count) || 0),
    );
    const sliced = limit ? sorted.slice(0, limit) : sorted;
    return sliced.map((c, idx) => {
      const rank = idx + 1;
      return {
        id: c.course_id || rank,
        rank,
        name: c.course_name || "Unknown Course",
        payment_count: Number(c.payment_count) || 0,
        customer_count: Number(c.customer_count) || 0,
        demand:
          rank === 1
            ? "Highest Demand"
            : rank <= 3
              ? "High Demand"
              : "Consistent",
      };
    });
  };

  const filteredCoursesList = mapCoursesList(reportCounts?.courseResult);
  const companyTopCoursesList = mapCoursesList(
    reportCounts?.companies_top_10_courses,
    10,
  );

  const renderCoursesTable = (list, emptyMsg) => {
    const totPayments = list.reduce((s, c) => s + (c.payment_count || 0), 0);
    const totStudents = list.reduce((s, c) => s + (c.customer_count || 0), 0);
    return (
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 9,
          tableLayout: "fixed",
        }}
      >
        <thead>
          <tr style={{ background: "#1e1b4b", color: "#ffffff" }}>
            <th
              style={{ padding: "5.5px 5px", textAlign: "center", width: "8%" }}
            >
              Rank
            </th>
            <th
              style={{ padding: "5.5px 5px", textAlign: "left", width: "42%" }}
            >
              Course Name
            </th>
            <th
              style={{
                padding: "5.5px 5px",
                textAlign: "center",
                width: "18%",
              }}
            >
              Demand Indicator
            </th>
            <th
              style={{ padding: "5.5px 5px", textAlign: "right", width: "12%" }}
            >
              Students
            </th>
            <th
              style={{ padding: "5.5px 5px", textAlign: "right", width: "10%" }}
            >
              Share %
            </th>
            <th
              style={{ padding: "5.5px 5px", textAlign: "right", width: "10%" }}
            >
              Payments
            </th>
          </tr>
        </thead>
        <tbody>
          {list.length === 0 ? (
            <tr>
              <td
                colSpan={6}
                style={{
                  padding: "14px",
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                {emptyMsg}
              </td>
            </tr>
          ) : (
            <>
              {list.map((c, idx) => {
                const sharePct =
                  totPayments > 0
                    ? `${((c.payment_count / totPayments) * 100).toFixed(1)}%`
                    : "0.0%";
                return (
                  <tr
                    key={c.id || idx}
                    style={{
                      background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                      borderBottom: "1px solid #e2e8f0",
                    }}
                  >
                    <td
                      style={{
                        padding: "4.5px 5px",
                        textAlign: "center",
                        fontWeight: 700,
                        color: "#4338ca",
                      }}
                    >
                      #{c.rank}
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
                      {c.name}
                    </td>
                    <td
                      style={{
                        padding: "4.5px 5px",
                        textAlign: "center",
                        color: "#475569",
                        fontSize: 8.5,
                      }}
                    >
                      {c.demand}
                    </td>
                    <td
                      style={{
                        padding: "4.5px 5px",
                        textAlign: "right",
                        color: "#0284c7",
                        fontWeight: 600,
                      }}
                    >
                      {formatCount(c.customer_count)}
                    </td>
                    <td
                      style={{
                        padding: "4.5px 5px",
                        textAlign: "right",
                        color: "#475569",
                      }}
                    >
                      {sharePct}
                    </td>
                    <td
                      style={{
                        padding: "4.5px 5px",
                        textAlign: "right",
                        color: "#4f46e5",
                        fontWeight: 700,
                      }}
                    >
                      {formatCount(c.payment_count)}
                    </td>
                  </tr>
                );
              })}
              <tr
                style={{
                  background: "#f5f3ff",
                  borderTop: "2px solid #4f46e5",
                  fontWeight: 800,
                }}
              >
                <td
                  colSpan={3}
                  style={{ padding: "5.5px 5px", color: "#1e1b4b" }}
                >
                  GRAND TOTAL ({list.length} Courses)
                </td>
                <td
                  style={{
                    padding: "5.5px 5px",
                    textAlign: "right",
                    color: "#0284c7",
                  }}
                >
                  {formatCount(totStudents)}
                </td>
                <td style={{ padding: "5.5px 5px", textAlign: "right" }}>
                  {totPayments > 0 ? "100.0%" : "0.0%"}
                </td>
                <td
                  style={{
                    padding: "5.5px 5px",
                    textAlign: "right",
                    color: "#4f46e5",
                  }}
                >
                  {formatCount(totPayments)}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    );
  };

  if (filteredCoursesList.length <= 14) {
    pagesList.push(
      <div
        key="tp-pdf-courses-combined"
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            "3. TOP BEST-SELLING COURSES",
            "Filtered Rankings & Company-Wide Top 10 Courses",
            "#4f46e5",
          )}
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: "#1e1b4b",
              marginBottom: 5,
            }}
          >
            3A. Top Best-Selling Courses — Filtered (
            {filteredCoursesList.length})
          </div>
          {renderCoursesTable(
            filteredCoursesList,
            "No course payment data found for the selected criteria.",
          )}
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: "#1e1b4b",
              marginTop: 16,
              marginBottom: 5,
            }}
          >
            3B. Top 10 Company-Wide Best-Selling Courses (
            {companyTopCoursesList.length})
          </div>
          {renderCoursesTable(
            companyTopCoursesList,
            "No company-wide course payment data available.",
          )}
        </div>
      </div>,
    );
  } else {
    const ROWS_PER_PAGE = 34;
    for (let i = 0; i < filteredCoursesList.length; i += ROWS_PER_PAGE) {
      const cChunk = filteredCoursesList.slice(i, i + ROWS_PER_PAGE);
      const pageNum = Math.floor(i / ROWS_PER_PAGE) + 1;
      const totalCChunks = Math.ceil(
        filteredCoursesList.length / ROWS_PER_PAGE,
      );
      pagesList.push(
        <div
          key={`tp-pdf-courses-${pageNum}`}
          className="accounts_pdf_page"
          style={PAGE_STYLE}
        >
          <div>
            {renderPageHeader(
              `3A. TOP BEST-SELLING COURSES${totalCChunks > 1 ? ` (${pageNum}/${totalCChunks})` : ""}`,
              `Filtered Course Payment Rankings (${filteredCoursesList.length} Courses)`,
              "#4f46e5",
            )}
            {renderCoursesTable(
              cChunk,
              "No course payment data found for the selected criteria.",
            )}
          </div>
        </div>,
      );
    }
    pagesList.push(
      <div
        key="tp-pdf-courses-company"
        className="accounts_pdf_page"
        style={PAGE_STYLE}
      >
        <div>
          {renderPageHeader(
            "3B. TOP 10 COMPANY-WIDE BEST-SELLING COURSES",
            `Company-Wide Overall Course Demand (${companyTopCoursesList.length} Courses)`,
            "#4338ca",
          )}
          {renderCoursesTable(
            companyTopCoursesList,
            "No company-wide course payment data available.",
          )}
        </div>
      </div>,
    );
  }

  // ---------------------------------------------------------------------------
  // SECTION 4: TOP 10 TRAINERS LEADERBOARD (By Disbursed Amount & By Payment Count)
  // ---------------------------------------------------------------------------
  const mapTrainersList = (mode) => {
    const rawArr = Array.isArray(reportCounts?.top_10_trainers)
      ? reportCounts.top_10_trainers
      : [];
    const sorted = [...rawArr].sort((a, b) => {
      if (mode === "payments") {
        return (
          (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0) ||
          (Number(b.paid_amount) || 0) - (Number(a.paid_amount) || 0)
        );
      }
      return (
        (Number(b.paid_amount) || 0) - (Number(a.paid_amount) || 0) ||
        (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0)
      );
    });
    return sorted.slice(0, 10).map((t, idx) => {
      const rank = idx + 1;
      return {
        id: t.trainer_id || rank,
        rank,
        trainer_name: t.trainer_name || "Trainer",
        course_name: t.course_name || "Course",
        payment_count: Number(t.payment_count) || 0,
        paid_amount: Number(t.paid_amount) || 0,
        demand:
          rank === 1
            ? "Top Remuneration"
            : rank <= 3
              ? "Star Trainer"
              : "High Performer",
      };
    });
  };

  const trainersByAmountList = mapTrainersList("amount");
  const trainersByPaymentsList = mapTrainersList("payments");

  const renderTrainersTable = (list, accentBg, accentColor) => {
    const totAmt = list.reduce((s, t) => s + (t.paid_amount || 0), 0);
    const totCnt = list.reduce((s, t) => s + (t.payment_count || 0), 0);
    return (
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 9,
          tableLayout: "fixed",
        }}
      >
        <thead>
          <tr style={{ background: accentBg, color: "#ffffff" }}>
            <th
              style={{ padding: "5.5px 5px", textAlign: "center", width: "8%" }}
            >
              Rank
            </th>
            <th
              style={{ padding: "5.5px 5px", textAlign: "left", width: "26%" }}
            >
              Trainer Name
            </th>
            <th
              style={{ padding: "5.5px 5px", textAlign: "left", width: "24%" }}
            >
              Course / Specialization
            </th>
            <th
              style={{
                padding: "5.5px 5px",
                textAlign: "center",
                width: "16%",
              }}
            >
              Tier
            </th>
            <th
              style={{ padding: "5.5px 5px", textAlign: "right", width: "10%" }}
            >
              Payments
            </th>
            <th
              style={{ padding: "5.5px 5px", textAlign: "right", width: "16%" }}
            >
              Disbursed Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {list.length === 0 ? (
            <tr>
              <td
                colSpan={6}
                style={{
                  padding: "14px",
                  textAlign: "center",
                  color: "#94a3b8",
                }}
              >
                No trainer payout data found for the selected criteria.
              </td>
            </tr>
          ) : (
            <>
              {list.map((t, idx) => (
                <tr
                  key={t.id || idx}
                  style={{
                    background: idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <td
                    style={{
                      padding: "4.5px 5px",
                      textAlign: "center",
                      fontWeight: 700,
                      color: accentColor,
                    }}
                  >
                    #{t.rank}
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
                    {t.trainer_name}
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
                    {t.course_name}
                  </td>
                  <td
                    style={{
                      padding: "4.5px 5px",
                      textAlign: "center",
                      color: "#475569",
                      fontSize: 8.5,
                    }}
                  >
                    {stripEmoji(t.demand) || "-"}
                  </td>
                  <td
                    style={{
                      padding: "4.5px 5px",
                      textAlign: "right",
                      fontWeight: 600,
                      color: "#334155",
                    }}
                  >
                    {formatCount(t.payment_count)}
                  </td>
                  <td
                    style={{
                      padding: "4.5px 5px",
                      textAlign: "right",
                      color: accentColor,
                      fontWeight: 700,
                    }}
                  >
                    {formatINR(t.paid_amount)}
                  </td>
                </tr>
              ))}
              <tr
                style={{
                  background: "#ecfdf5",
                  borderTop: `2px solid ${accentColor}`,
                  fontWeight: 800,
                }}
              >
                <td
                  colSpan={4}
                  style={{ padding: "5.5px 5px", color: "#064e3b" }}
                >
                  GRAND TOTAL ({list.length} Trainers)
                </td>
                <td
                  style={{
                    padding: "5.5px 5px",
                    textAlign: "right",
                    color: "#334155",
                  }}
                >
                  {formatCount(totCnt)}
                </td>
                <td
                  style={{
                    padding: "5.5px 5px",
                    textAlign: "right",
                    color: accentColor,
                  }}
                >
                  {formatINR(totAmt)}
                </td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    );
  };

  pagesList.push(
    <div
      key="tp-pdf-trainers-combined"
      className="accounts_pdf_page"
      style={PAGE_STYLE}
    >
      <div>
        {renderPageHeader(
          "4. TOP 10 TRAINERS LEADERBOARD",
          "Ranked By Disbursed Amount & By Payment Count",
          "#059669",
        )}
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: "#065f46",
            marginBottom: 5,
          }}
        >
          4A. Top 10 Trainers — By Disbursed Amount (
          {trainersByAmountList.length})
        </div>
        {renderTrainersTable(trainersByAmountList, "#065f46", "#059669")}
        <div
          style={{
            fontSize: 10,
            fontWeight: 700,
            color: "#1e1b4b",
            marginTop: 16,
            marginBottom: 5,
          }}
        >
          4B. Top 10 Trainers — By Payment Count (
          {trainersByPaymentsList.length})
        </div>
        {renderTrainersTable(trainersByPaymentsList, "#0284c7", "#0284c7")}
      </div>
    </div>,
  );

  const totalPages = pagesList.length;

  return (
    <div style={{ width: 800, background: "#ffffff" }}>
      {pagesList.map((pageEl, pageIdx) =>
        React.cloneElement(
          pageEl,
          { key: pageEl.key || `tp-pdf-page-${pageIdx}` },
          pageEl.props.children,
          renderPageFooter(pageIdx + 1, totalPages),
        ),
      )}
    </div>
  );
}

/**
 * Skeleton Loader for Trainer Payment Report
 */
function TrainerPaymentReportSkeleton() {
  return (
    <div className="presales_skeleton_wrapper">
      {/* 1. Executive Summary Skeleton (6 Cards + 2 Funnel Cards) */}
      <div className="presales_section_header" style={{ marginTop: 20 }}>
        <h2 className="presales_section_title">
          <HiOutlineClipboardDocumentCheck
            style={{ color: "#0284c7" }}
            size={19}
          />{" "}
          Trainer Payment Executive Summary
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: "#e0f2fe", color: "#0284c7" }}
        >
          Disbursement & Liability KPIs
        </span>
      </div>

      <Row gutter={[16, 16]}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Col xs={24} sm={12} md={12} lg={6} xl={6} key={i}>
            <div className="presales_stat_card">
              <div className="presales_card_top">
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 90, height: 14 }}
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

      {/* Trainers & Customers Separate Funnel Container Skeleton */}
      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col xs={24} sm={24} md={16} lg={12} xl={12}>
          <div
            className="presales_funnel_container"
            style={{ marginBottom: 0 }}
          >
            <div className="presales_funnel_steps">
              {[1, 2].map((i) => (
                <div
                  key={`skeleton-funnel-${i}`}
                  className="presales_funnel_step"
                >
                  <div className="presales_funnel_step_header">
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: "60%", height: 13 }}
                    />
                    <div
                      className="presales_funnel_count_row"
                      style={{ marginTop: 8 }}
                    >
                      <Skeleton.Input
                        active
                        style={{ width: 45, height: 22 }}
                      />
                      <Skeleton.Input
                        active
                        size="small"
                        style={{ width: 75, height: 14 }}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Col>
      </Row>

      {/* 2. Funnel Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <TbTargetArrow style={{ color: "#0284c7" }} size={19} /> Payment Claim
          & Disbursement Pipeline
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: "#e0f2fe", color: "#0284c7" }}
        >
          5 Key Disbursement Milestones
        </span>
      </div>

      <div className="presales_funnel_container">
        <div className="presales_funnel_steps">
          {[1, 2, 3, 4, 5].map((i) => (
            <React.Fragment key={i}>
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: "80%", height: 13 }}
                  />
                  <div
                    className="presales_funnel_count_row"
                    style={{ marginTop: 8 }}
                  >
                    <Skeleton.Input active style={{ width: 50, height: 22 }} />
                    <Skeleton.Input
                      active
                      size="small"
                      style={{ width: 45, height: 14 }}
                    />
                  </div>
                </div>
              </div>
              {i < 5 && <FiArrowRight className="presales_funnel_arrow" />}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* 3. Commercial Model & Training Delivery Split Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <TbReportAnalytics style={{ color: "#0284c7" }} size={19} />{" "}
          Commercial Model & Training Delivery Split
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: "#e0f2fe", color: "#0284c7" }}
        >
          Revenue Framework & Delivery Methods
        </span>
      </div>

      <Row gutter={[16, 16]}>
        {[1, 2].map((i) => (
          <Col xs={24} md={12} key={i}>
            <div
              className="presales_stat_card"
              style={{ padding: "18px 20px" }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 14,
                }}
              >
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 140, height: 16 }}
                />
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: 50, height: 16 }}
                />
              </div>
              <div
                style={{ display: "flex", flexDirection: "column", gap: 14 }}
              >
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: "100%", height: 16 }}
                />
                <Skeleton.Input
                  active
                  size="small"
                  style={{ width: "100%", height: 16 }}
                />
              </div>
            </div>
          </Col>
        ))}
      </Row>

      {/* 4. Top 10 Best-Selling Courses Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <HiOutlineTrophy style={{ color: "#d97706" }} size={18} /> Top 10
          Best-Selling Courses
        </h2>
        <span className="presales_section_title_badge">
          Demand & Distribution Analysis
        </span>
      </div>

      <Row gutter={[16, 16]}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Col xs={24} md={12} key={i}>
            <div className="admission_course_card">
              <Skeleton.Input active style={{ width: "100%", height: 35 }} />
            </div>
          </Col>
        ))}
      </Row>

      {/* 5. Top 10 Trainers Leaderboard Skeleton */}
      <div className="presales_section_header" style={{ marginTop: 28 }}>
        <h2 className="presales_section_title">
          <FiUsers style={{ color: "#0284c7" }} size={18} /> Top 10 Trainers
          Leaderboard
        </h2>
        <span className="presales_section_title_badge">
          Remuneration & Claims Leaderboard
        </span>
      </div>

      <Row gutter={[16, 16]}>
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Col xs={24} md={12} key={i}>
            <div className="admission_course_card">
              <Skeleton.Input active style={{ width: "100%", height: 35 }} />
            </div>
          </Col>
        ))}
      </Row>

      {/* 6. Disbursement Reach & Turnaround (TAT) Skeleton (4 Compact Cards) */}
      <div className="presales_section_header" style={{ marginTop: 26 }}>
        <h2 className="presales_section_title">
          <FiUsers style={{ color: "#0284c7" }} size={19} /> Disbursement Reach
          & Turnaround (TAT)
        </h2>
        <span
          className="presales_section_title_badge"
          style={{ background: "#e0f2fe", color: "#0284c7" }}
        >
          Beneficiary Volume & SLA Performance
        </span>
      </div>

      <Row gutter={[16, 16]} style={{ marginBottom: 28 }}>
        {[1, 2, 3, 4].map((i) => (
          <Col xs={24} sm={12} md={12} lg={6} key={i}>
            <div className="presales_stat_card">
              <div className="presales_card_top">
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 6 }}
                >
                  <Skeleton.Input
                    active
                    size="small"
                    style={{ width: 100, height: 14 }}
                  />
                  <Skeleton.Input
                    active
                    style={{ width: 110, height: 26, marginTop: 4 }}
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
                  style={{ width: 65, height: 13 }}
                />
              </div>
            </div>
          </Col>
        ))}
      </Row>
    </div>
  );
}

export default function TrainerPaymentReport({
  onBack,
  summaryStartAndEndDate,
}) {
  const regionOptions = useSelector((state) => state.globalregionslist) || [];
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
        return { regionId: 3, disabled: true };
      } else if (userId.startsWith("CHN")) {
        return { regionId: 1, disabled: true };
      } else if (userId.startsWith("BNG")) {
        return { regionId: 2, disabled: true };
      }
    } catch (e) {
      console.error("Error reading loginUserDetails:", e);
    }
    return { regionId: null, disabled: false };
  };

  const roleRegionConfig = getRoleBasedRegionConfig();

  // Filter States
  const [selectedDates, setSelectedDates] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState(
    roleRegionConfig.regionId,
  );
  const [isRegionDisabled, setIsRegionDisabled] = useState(
    roleRegionConfig.disabled,
  );
  const [selectedBranchId, setSelectedBranchId] = useState(null);
  const [filterBranchOptions, setFilterBranchOptions] = useState([]);

  // Loading & Export States
  const [activeTab, setActiveTab] = useState("summary"); // "summary" | "detailed"
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [courseFilterType, setCourseFilterType] = useState("courseResult"); // "courseResult" | "company"
  const [showAllCourses, setShowAllCourses] = useState(false);
  const [trainerFilterType, setTrainerFilterType] = useState("amount"); // "amount" | "payments"
  const [showAllTrainers, setShowAllTrainers] = useState(false);

  // Raw API Data State
  const [reportCounts, setReportCounts] = useState({
    total_master_amount: 0,
    total_master_count: 0,
    link_sent_count: 0,
    link_sent_amount: 0,
    requested_count: 0,
    requested_amount: 0,
    awaiting_finance_count: 0,
    awaiting_finance_amount: 0,
    paid_count: 0,
    paid_amount: 0,
    balance_count: 0,
    balance_amount: 0,
    batch_count: 0,
    batch_amount: 0,
    pay_per_head_count: 0,
    pay_per_head_amount: 0,
    links_dispatched_count: 0,
    links_dispatched_amount: 0,
    claim_submitted_count: 0,
    claim_submitted_amount: 0,
    paid_total_trainer_count: 0,
    not_paid_total_trainer_count: 0,
    paid_total_customer_count: 0,
    not_paid_total_customer_count: 0,
    customer_paid_count: 0,
    trainer_paid_count: 0,
    by_paid_amount: 0,
    online_customer_count: 0,
    online_total_amount: 0,
    classroom_customer_count: 0,
    classroom_total_amount: 0,
    class_mode_avgDays: 0,
    class_mode_percentage: 0,
    courseResult: [],
    companies_top_10_courses: [],
    top_10_trainers: [],
  });
  const [paymentRequests, setPaymentRequests] = useState([]);
  const [statusCounts, setStatusCounts] = useState({
    total: 0,
    link_sent: 0,
    requested: 0,
    awaiting_finance: 0,
    paid: 0,
  });

  // Initial Date Setup and Role-Based Region Selection
  useEffect(() => {
    const getLoginUserDetails = localStorage.getItem("loginUserDetails");
    const convertAsJson = getLoginUserDetails
      ? JSON.parse(getLoginUserDetails)
      : null;

    let targetDates = [];
    if (summaryStartAndEndDate && summaryStartAndEndDate.length === 2) {
      targetDates = summaryStartAndEndDate;
    } else {
      targetDates = getThisMonthDateRange();
    }
    setSelectedDates(targetDates);

    const userId = convertAsJson?.user_id
      ? String(convertAsJson.user_id).toUpperCase()
      : "";

    let assignedRegionId = null;
    if (userId.startsWith("HUB")) {
      assignedRegionId = 3;
      setSelectedRegionId(3);
      setIsRegionDisabled(true);
      getBranchesData(3);
    } else if (userId.startsWith("CHN")) {
      assignedRegionId = 1;
      setSelectedRegionId(1);
      setIsRegionDisabled(true);
      getBranchesData(1);
    } else if (userId.startsWith("BNG")) {
      assignedRegionId = 2;
      setSelectedRegionId(2);
      setIsRegionDisabled(true);
      getBranchesData(2);
    } else {
      setSelectedRegionId(null);
      setIsRegionDisabled(false);
    }

    fetchTrainerPaymentData({
      dates: targetDates,
      regionId: assignedRegionId,
      branchId: null,
    });
  }, [summaryStartAndEndDate]);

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
          setSelectedBranchId(branch_data[0]?.id);
        }
      } else {
        setFilterBranchOptions([]);
      }
    } catch (error) {
      setFilterBranchOptions([]);
      console.log("branches error", error);
    }
  };

  // Main Data Fetcher
  const fetchTrainerPaymentData = async (overrides = {}) => {
    setIsLoading(true);

    const dates = Array.isArray(overrides)
      ? overrides
      : overrides.dates || selectedDates;
    const regionId =
      overrides.regionId !== undefined ? overrides.regionId : selectedRegionId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : selectedBranchId;

    const startDate = dates?.[0] ? moment(dates[0]).format("YYYY-MM-DD") : null;
    const endDate = dates?.[1] ? moment(dates[1]).format("YYYY-MM-DD") : null;

    const payload = {
      type: "RaiseDate",
      start_date: startDate,
      end_date: endDate,
      page: 1,
      limit: 10000, // Fetch broad cohort for accurate analytical aggregations
      ...(regionId && { region_id: regionId }),
      ...(branchId && { branch_id: branchId }),
    };

    try {
      const response = await getTrainerReportsCounts(payload);
      const apiData =
        response?.data?.data || response?.data?.result || response?.data || {};

      setReportCounts({
        total_master_amount: Number(apiData.total_master_amount) || 0,
        total_master_count: Number(apiData.total_master_count) || 0,
        link_sent_count: Number(apiData.link_sent_count) || 0,
        link_sent_amount: Number(apiData.link_sent_amount) || 0,
        requested_count: Number(apiData.requested_count) || 0,
        requested_amount: Number(apiData.requested_amount) || 0,
        awaiting_finance_count: Number(apiData.awaiting_finance_count) || 0,
        awaiting_finance_amount: Number(apiData.awaiting_finance_amount) || 0,
        paid_count: Number(apiData.paid_count) || 0,
        paid_amount: Number(apiData.paid_amount) || 0,
        balance_count: Number(apiData.balance_count) || 0,
        balance_amount: Number(apiData.balance_amount) || 0,
        batch_count: Number(apiData.batch_count) || 0,
        batch_amount: Number(apiData.batch_amount) || 0,
        pay_per_head_count: Number(apiData.pay_per_head_count) || 0,
        pay_per_head_amount: Number(apiData.pay_per_head_amount) || 0,
        links_dispatched_count: Number(apiData.links_dispatched_count) || 0,
        links_dispatched_amount: Number(apiData.links_dispatched_amount) || 0,
        claim_submitted_count: Number(apiData.claim_submitted_count) || 0,
        claim_submitted_amount: Number(apiData.claim_submitted_amount) || 0,
        paid_total_trainer_count: Number(apiData.paid_total_trainer_count) || 0,
        not_paid_total_trainer_count:
          Number(apiData.not_paid_total_trainer_count) || 0,
        paid_total_customer_count:
          Number(apiData.paid_total_customer_count) || 0,
        not_paid_total_customer_count:
          Number(apiData.not_paid_total_customer_count) || 0,
        customer_paid_count: Number(apiData.customer_paid_count) || 0,
        trainer_paid_count: Number(apiData.trainer_paid_count) || 0,
        by_paid_amount: Number(apiData.by_paid_amount) || 0,
        online_customer_count: Number(apiData.online_customer_count) || 0,
        online_total_amount: Number(apiData.online_total_amount) || 0,
        classroom_customer_count: Number(apiData.classroom_customer_count) || 0,
        classroom_total_amount: Number(apiData.classroom_total_amount) || 0,
        class_mode_avgDays:
          apiData.class_mode_avgDays !== undefined &&
          apiData.class_mode_avgDays !== null &&
          !isNaN(Number(apiData.class_mode_avgDays))
            ? Number(apiData.class_mode_avgDays)
            : 0,
        class_mode_percentage:
          apiData.class_mode_percentage !== undefined &&
          apiData.class_mode_percentage !== null &&
          !isNaN(Number(apiData.class_mode_percentage))
            ? Number(apiData.class_mode_percentage)
            : 0,
        courseResult: Array.isArray(apiData.courseResult)
          ? apiData.courseResult
          : [],
        companies_top_10_courses: Array.isArray(
          apiData.companies_top_10_courses,
        )
          ? apiData.companies_top_10_courses
          : [],
        top_10_trainers: Array.isArray(apiData.top_10_trainers)
          ? apiData.top_10_trainers
          : [],
      });

      setStatusCounts({
        total: Number(apiData.total_master_count) || 0,
        link_sent: Number(apiData.link_sent_count) || 0,
        requested: Number(apiData.requested_count) || 0,
        awaiting_finance: Number(apiData.awaiting_finance_count) || 0,
        paid: Number(apiData.paid_count) || 0,
      });

      if (Array.isArray(apiData.data)) {
        setPaymentRequests(apiData.data);
      } else if (Array.isArray(response?.data?.data?.data)) {
        setPaymentRequests(response.data.data.data);
      } else {
        setPaymentRequests([]);
      }
    } catch (error) {
      console.error("Error fetching trainer payments report counts:", error);
      CommonMessage("error", "Failed to fetch Trainer Payment Report data");
      setPaymentRequests([]);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    const DefaultStartDateAndEndDate = getThisMonthDateRange();
    setSelectedDates(DefaultStartDateAndEndDate);

    const roleConfig = getRoleBasedRegionConfig();
    setSelectedRegionId(roleConfig.regionId);
    setSelectedBranchId(null);

    if (roleConfig.regionId) {
      getBranchesData(roleConfig.regionId);
    } else {
      setFilterBranchOptions([]);
    }

    fetchTrainerPaymentData({
      dates: DefaultStartDateAndEndDate,
      regionId: roleConfig.regionId,
      branchId: null,
    });
  };

  const handleSwitchTab = (nextTab, updatedFilters = null) => {
    if (nextTab === "summary" && updatedFilters) {
      const nextDates =
        Array.isArray(updatedFilters.selectedDates) &&
        updatedFilters.selectedDates.length === 2
          ? updatedFilters.selectedDates
          : selectedDates;
      const nextReg =
        updatedFilters.selectedRegionId !== undefined
          ? updatedFilters.selectedRegionId
          : selectedRegionId;
      const nextBranch =
        updatedFilters.selectedBranchId !== undefined
          ? updatedFilters.selectedBranchId
          : selectedBranchId;

      setSelectedDates(nextDates);
      setSelectedRegionId(nextReg);
      setSelectedBranchId(nextBranch);

      if (nextReg) {
        getBranchesData(nextReg);
      } else {
        setFilterBranchOptions([]);
      }

      fetchTrainerPaymentData({
        dates: nextDates,
        regionId: nextReg,
        branchId: nextBranch,
      });
    }
    setActiveTab(nextTab);
  };

  // ---------------------------------------------------------------------------
  // Derived Analytical Metrics
  // ---------------------------------------------------------------------------
  const analytics = useMemo(() => {
    // Days diff calculation for daily averages
    const startDate = selectedDates?.[0] ? moment(selectedDates[0]) : null;
    const endDate = selectedDates?.[1] ? moment(selectedDates[1]) : null;
    const daysDiff =
      startDate && endDate && startDate.isValid() && endDate.isValid()
        ? Math.max(1, endDate.diff(startDate, "days") + 1)
        : 1;

    // Primary metrics mapped directly from API Report Counts
    const totalPayoutClaimed = Number(reportCounts.total_master_amount) || 0;
    const totalPayoutClaimedCount =
      Number(reportCounts.total_master_count) || 0;

    const totalDisbursed = Number(reportCounts.paid_amount) || 0;
    const paidCount = Number(reportCounts.paid_count) || 0;

    const readyToPayAmount = Number(reportCounts.awaiting_finance_amount) || 0;
    const awaitingFinanceCount =
      Number(reportCounts.awaiting_finance_count) || 0;

    const claimedAmount = Number(reportCounts.requested_amount) || 0;
    const requestedCount = Number(reportCounts.requested_count) || 0;

    const linkSentAmount = Number(reportCounts.link_sent_amount) || 0;
    const linkSentCount = Number(reportCounts.link_sent_count) || 0;

    const payPerHeadAmount = Number(reportCounts.pay_per_head_amount) || 0;
    const payPerHeadCount = Number(reportCounts.pay_per_head_count) || 0;

    const batchAmount = Number(reportCounts.batch_amount) || 0;
    const batchCount = Number(reportCounts.batch_count) || 0;

    const balanceAmount = Number(reportCounts.balance_amount) || 0;
    const balanceCount = Number(reportCounts.balance_count) || 0;

    // Executive Summary: 2 new card counts
    const notPaidTotalTrainerCount =
      Number(reportCounts.not_paid_total_trainer_count) || 0;
    const notPaidTotalCustomerCount =
      Number(reportCounts.not_paid_total_customer_count) || 0;

    // Trainer & Customer Distribution
    const trainersPaidCount =
      Number(reportCounts.paid_total_trainer_count) || 0;
    const customersPaidCount =
      Number(reportCounts.paid_total_customer_count) || 0;
    // Total Trainers & Customers (Sum of Paid + Not Paid)
    const totalTrainersCount = trainersPaidCount + notPaidTotalTrainerCount;
    const totalCustomersCount = customersPaidCount + notPaidTotalCustomerCount;

    // Daily Averages of Paid Trainers & Customers
    const paidTrainersDailyAvg =
      daysDiff > 0 ? (trainersPaidCount / daysDiff).toFixed(1) : "0.0";
    const paidCustomersDailyAvg =
      daysDiff > 0 ? (customersPaidCount / daysDiff).toFixed(1) : "0.0";

    // Paid Rates (Percentages)
    const paidTrainerRate =
      totalTrainersCount > 0
        ? ((trainersPaidCount / totalTrainersCount) * 100).toFixed(1)
        : "0.0";
    const paidCustomerRate =
      totalCustomersCount > 0
        ? ((customersPaidCount / totalCustomersCount) * 100).toFixed(1)
        : "0.0";

    // Lifecycle / Funnel counts & amounts
    const linksDispatchedCount =
      Number(reportCounts.links_dispatched_count) || 0;
    const linksDispatchedAmount =
      Number(reportCounts.links_dispatched_amount) || 0;
    const claimSubmittedCount = Number(reportCounts.claim_submitted_count) || 0;
    const claimSubmittedAmount =
      Number(reportCounts.claim_submitted_amount) || 0;

    // Optional detailed metrics computed if transaction array is provided
    let overdueCount = 0;
    let overdueAmount = 0;
    let onTimeCount = 0;
    let fallbackOnlineAmount = 0;
    let fallbackOnlineCount = 0;
    let fallbackClassroomAmount = 0;
    let fallbackClassroomCount = 0;
    let totalDaysTaken = 0;
    let paidRecordsWithDays = 0;

    const paidTrainersSet = new Set();
    const paidCustomersSet = new Set();
    const now = moment();

    if (Array.isArray(paymentRequests) && paymentRequests.length > 0) {
      paymentRequests.forEach((req) => {
        const reqAmt = Number(
          req.request_amount || req.commercial || req.batch_amount || 0,
        );
        const status = req.status || "";
        const isPaid =
          status === "Paid" ||
          status === "Completed" ||
          status.toLowerCase() === "paid" ||
          status.toLowerCase() === "completed";

        if (isPaid) {
          const trainerKey =
            req.trainer_id || req.trainer_name || req.trainer_code;
          if (trainerKey) {
            paidTrainersSet.add(trainerKey);
          }

          if (Array.isArray(req.students) && req.students.length > 0) {
            req.students.forEach((student) => {
              const custKey =
                typeof student === "object"
                  ? student.customer_id ||
                    student.id ||
                    student.student_id ||
                    student.customer_name ||
                    student.name
                  : student;
              if (custKey) {
                paidCustomersSet.add(custKey);
              }
            });
          }
          if (
            req.customer_id ||
            req.customer_name ||
            req.student_id ||
            req.candidate_name
          ) {
            const directCustKey =
              req.customer_id ||
              req.customer_name ||
              req.student_id ||
              req.candidate_name;
            paidCustomersSet.add(directCustKey);
          }

          if (
            req.days_taken_topay !== undefined &&
            req.days_taken_topay !== null
          ) {
            totalDaysTaken += Number(req.days_taken_topay);
            paidRecordsWithDays++;
          }
        }

        // SLA & Deadline Tracking
        if (req.deadline_date) {
          const deadline = moment(req.deadline_date);
          if (!isPaid && deadline.isBefore(now)) {
            overdueCount++;
            overdueAmount += reqAmt;
          } else if (isPaid) {
            const paidD = req.paid_date ? moment(req.paid_date) : null;
            if (paidD && paidD.isAfter(deadline)) {
              overdueCount++;
            } else {
              onTimeCount++;
            }
          }
        }

        // Mode Split fallback
        const mode = req.mode_of_training || req.training_mode || "";
        if (mode.toLowerCase().includes("online")) {
          fallbackOnlineAmount += reqAmt;
          fallbackOnlineCount++;
        } else if (mode.toLowerCase().includes("classroom")) {
          fallbackClassroomAmount += reqAmt;
          fallbackClassroomCount++;
        }
      });
    }

    const totalClaimsCount =
      totalPayoutClaimedCount ||
      statusCounts.total ||
      paymentRequests.length ||
      0;
    const payoutRealizationRate =
      totalPayoutClaimed > 0
        ? ((totalDisbursed / totalPayoutClaimed) * 100).toFixed(1)
        : "0.0";

    // Training Mode Split (API Metrics Mapping)
    const onlineCount =
      reportCounts.online_customer_count !== undefined &&
      reportCounts.online_customer_count !== null &&
      !isNaN(Number(reportCounts.online_customer_count))
        ? Number(reportCounts.online_customer_count)
        : fallbackOnlineCount;

    const onlineAmount =
      reportCounts.online_total_amount !== undefined &&
      reportCounts.online_total_amount !== null &&
      !isNaN(Number(reportCounts.online_total_amount))
        ? Number(reportCounts.online_total_amount)
        : fallbackOnlineAmount;

    const classroomCount =
      reportCounts.classroom_customer_count !== undefined &&
      reportCounts.classroom_customer_count !== null &&
      !isNaN(Number(reportCounts.classroom_customer_count))
        ? Number(reportCounts.classroom_customer_count)
        : fallbackClassroomCount;

    const classroomAmount =
      reportCounts.classroom_total_amount !== undefined &&
      reportCounts.classroom_total_amount !== null &&
      !isNaN(Number(reportCounts.classroom_total_amount))
        ? Number(reportCounts.classroom_total_amount)
        : fallbackClassroomAmount;

    // Turnaround (TAT) & SLA Health (API Metrics Mapping)
    const disbursementPaidTrinerCount =
      Number(reportCounts.trainer_paid_count) || 0;
    const disbursementPaidCustomerCount =
      Number(reportCounts.customer_paid_count) || 0;
    const amountDistributed = Number(reportCounts.by_paid_amount) || 0;
    const rawAvgDays =
      reportCounts.class_mode_avgDays !== undefined &&
      reportCounts.class_mode_avgDays !== null
        ? Number(reportCounts.class_mode_avgDays)
        : null;
    const averageDaysTaken =
      rawAvgDays !== null && !isNaN(rawAvgDays)
        ? Number.isInteger(rawAvgDays)
          ? rawAvgDays.toString()
          : rawAvgDays.toFixed(1)
        : paidRecordsWithDays > 0
          ? (totalDaysTaken / paidRecordsWithDays).toFixed(1)
          : "0";

    const rawOnTime =
      reportCounts.class_mode_percentage !== undefined &&
      reportCounts.class_mode_percentage !== null
        ? Number(reportCounts.class_mode_percentage)
        : null;
    const onTimeRate =
      rawOnTime !== null && !isNaN(rawOnTime)
        ? Number.isInteger(rawOnTime)
          ? rawOnTime.toString()
          : rawOnTime.toFixed(1)
        : paidRecordsWithDays > 0
          ? ((onTimeCount / paidRecordsWithDays) * 100).toFixed(1)
          : "0";

    return {
      totalPayoutClaimed,
      totalPayoutClaimedCount,
      totalDisbursed,
      paidCount,
      readyToPayAmount,
      awaitingFinanceCount,
      claimedAmount,
      requestedCount,
      linkSentAmount,
      linkSentCount,
      balanceAmount,
      balanceCount,
      balanceDailyAvg: Math.round(balanceAmount / daysDiff),
      balanceShareUnclaimed:
        balanceCount > 0
          ? ((linkSentCount / balanceCount) * 100).toFixed(1)
          : "0.0",
      balanceShareClaimed:
        balanceCount > 0
          ? ((requestedCount / balanceCount) * 100).toFixed(1)
          : "0.0",
      balanceShareReadyToPay:
        balanceCount > 0
          ? ((awaitingFinanceCount / balanceCount) * 100).toFixed(1)
          : "0.0",
      readyToPayCount: awaitingFinanceCount,
      approvedClaimsCount: awaitingFinanceCount + paidCount,
      approvedClaimsAmount: readyToPayAmount + totalDisbursed,
      paidCountRate:
        totalClaimsCount > 0
          ? ((paidCount / totalClaimsCount) * 100).toFixed(1)
          : "0.0",
      balanceCountRate:
        totalClaimsCount > 0
          ? ((balanceCount / totalClaimsCount) * 100).toFixed(1)
          : "0.0",
      paidAmountRate:
        totalPayoutClaimed > 0
          ? ((totalDisbursed / totalPayoutClaimed) * 100).toFixed(1)
          : "0.0",
      balanceAmountRate:
        totalPayoutClaimed > 0
          ? ((balanceAmount / totalPayoutClaimed) * 100).toFixed(1)
          : "0.0",
      // Executive Summary: 2 new card counts & analytical totals
      notPaidTotalTrainerCount,
      notPaidTotalCustomerCount,
      totalTrainersCount,
      totalCustomersCount,
      paidTrainersDailyAvg,
      paidCustomersDailyAvg,
      paidTrainerRate,
      paidCustomerRate,
      // Lifecycle / Funnel counts & amounts
      linksDispatchedCount,
      linksDispatchedAmount,
      claimSubmittedCount,
      claimSubmittedAmount,
      overdueCount,
      overdueAmount,
      payoutRealizationRate,
      averageDaysTaken,
      onTimeRate,
      daysDiff,
      totalClaimsCount,
      // Trainer & Customer Distribution KPIs
      trainersPaidCount,
      customersPaidCount,
      amountDistributed,
      amountDistributedDailyAvg: Math.round(amountDistributed / daysDiff),
      // Daily Averages & Per-Claim Average
      claimedDailyAvg: Math.round(totalPayoutClaimed / daysDiff),
      claimedAvg:
        totalClaimsCount > 0
          ? Math.round(totalPayoutClaimed / totalClaimsCount)
          : 0,
      disbursedDailyAvg: Math.round(totalDisbursed / daysDiff),
      readyToPayDailyAvg: Math.round(readyToPayAmount / daysDiff),
      awaitingApprovalDailyAvg: Math.round(claimedAmount / daysDiff),
      linkSentDailyAvg: Math.round(linkSentAmount / daysDiff),
      // Commercial Split
      payPerHeadAmount,
      payPerHeadCount,
      batchAmount,
      batchCount,
      // Mode Split (UI Metrics & Exact API Field Aliases)
      onlineAmount,
      onlineCount,
      classroomAmount,
      classroomCount,
      online_customer_count: onlineCount,
      online_total_amount: onlineAmount,
      classroom_customer_count: classroomCount,
      classroom_total_amount: classroomAmount,
      // Payout TAT & SLA Health
      disbursementPaidTrinerCount,
      disbursementPaidCustomerCount,
      class_mode_avgDays: averageDaysTaken,
      class_mode_percentage: onTimeRate,
    };
  }, [reportCounts, paymentRequests, statusCounts, selectedDates]);

  // ---------------------------------------------------------------------------
  // Top 10 Best-Selling Courses Leaderboard Data Model
  // Maps directly from courseResult / companies_top_10_courses from API
  // ---------------------------------------------------------------------------
  const topCourses = useMemo(() => {
    const activeCoursesRaw =
      courseFilterType === "company"
        ? reportCounts?.companies_top_10_courses || []
        : reportCounts?.courseResult || [];

    const sortedCourses = [...activeCoursesRaw].sort(
      (a, b) =>
        (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0) ||
        (Number(b.customer_count) || 0) - (Number(a.customer_count) || 0),
    );

    const coursesToMap =
      courseFilterType === "company"
        ? sortedCourses.slice(0, 10)
        : sortedCourses;

    const totalPaymentsInList = coursesToMap.reduce(
      (acc, c) => acc + (Number(c.payment_count) || 0),
      0,
    );

    return coursesToMap.map((c, idx) => {
      const paymentCount = Number(c.payment_count) || 0;
      const customerCount = Number(c.customer_count) || 0;
      const rank = idx + 1;
      const demand =
        rank === 1
          ? "🔥 Highest Demand"
          : rank <= 3
            ? "🔥 High Demand"
            : "▲ Consistent";

      return {
        id: c.course_id || idx + 1,
        rank,
        name: c.course_name || "Unknown Course",
        payment_count: paymentCount,
        customer_count: customerCount,
        demand,
      };
    });
  }, [reportCounts, courseFilterType]);

  const maxCourseCount = Math.max(
    1,
    ...(topCourses.map((c) => c.payment_count) || [1]),
  );

  // ---------------------------------------------------------------------------
  // Top 10 Trainers Leaderboard Data Model
  // Maps directly from top_10_trainers from API
  // ---------------------------------------------------------------------------
  const topTrainersList = useMemo(() => {
    const rawList = Array.isArray(reportCounts?.top_10_trainers)
      ? reportCounts.top_10_trainers
      : [];

    const sortedTrainers = [...rawList].sort((a, b) => {
      if (trainerFilterType === "payments") {
        return (
          (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0) ||
          (Number(b.paid_amount) || 0) - (Number(a.paid_amount) || 0)
        );
      }
      return (
        (Number(b.paid_amount) || 0) - (Number(a.paid_amount) || 0) ||
        (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0)
      );
    });

    const listToMap = sortedTrainers.slice(0, 10);

    const totalPaidInList = listToMap.reduce(
      (acc, t) => acc + (Number(t.paid_amount) || 0),
      0,
    );

    return listToMap.map((t, idx) => {
      const paidAmount = Number(t.paid_amount) || 0;
      const paymentCount = Number(t.payment_count) || 0;
      const rank = idx + 1;
      const demand =
        rank === 1
          ? "🏆 Top Remuneration"
          : rank <= 3
            ? "⭐ Star Trainer"
            : "✓ High Performer";

      return {
        id: t.trainer_id || idx + 1,
        rank,
        trainer_name: t.trainer_name || "Trainer",
        course_name: t.course_name || "Course",
        payment_count: paymentCount,
        paid_amount: paidAmount,
        demand,
      };
    });
  }, [reportCounts, trainerFilterType]);

  const maxTrainerMetric = Math.max(
    1,
    ...(topTrainersList.map((t) =>
      trainerFilterType === "payments" ? t.payment_count : t.paid_amount,
    ) || [1]),
  );

  // ---------------------------------------------------------------------------
  // PDF Export (Table-based High-Res A4 Portrait matching AdmissionReport.jsx)
  // ---------------------------------------------------------------------------
  const handleDownloadPDF = async () => {
    if (isLoading) {
      CommonMessage("warning", "Please wait for report data to finish loading");
      return;
    }

    const toastKey = "trainer-payment-summary-pdf-export";
    try {
      setIsExporting(true);
      message.loading({
        content: "Preparing Trainer Payments Summary PDF...",
        key: toastKey,
        duration: 0,
      });

      await new Promise((resolve) => setTimeout(resolve, 80));

      if (document.fonts) {
        await document.fonts.ready;
      }

      if (!pdfExportRef.current) {
        throw new Error("Export container not ready");
      }

      const filename = `Trainer_Payments_Report_${getFormattedDateString(selectedDates[0], selectedDates[1])}.pdf`;
      const exported = await exportReportPagesToPdf({
        rootEl: pdfExportRef.current,
        filename,
        logoPath: "/crm.png",
        onProgress: (curr, total) => {
          if (curr === 1 || curr === total || curr % 5 === 0) {
            message.loading({
              content: `Preparing Trainer Payments Summary PDF (${curr}/${total})...`,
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
      CommonMessage("success", "Trainer Payments PDF downloaded successfully!");
    } catch (error) {
      message.destroy(toastKey);
      console.error("PDF Export Error:", error);
      CommonMessage("error", "Failed to generate PDF report");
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
      rows.push(["ACTE CRM — Trainer Payments & Disbursement Report"]);
      rows.push([
        "Filter Period:",
        selectedDates?.[0]
          ? `${moment(selectedDates[0]).format("DD/MM/YYYY")} to ${moment(selectedDates[1]).format("DD/MM/YYYY")}`
          : "All Time",
      ]);
      rows.push(["Generated At:", moment().format("YYYY-MM-DD HH:mm:ss")]);
      rows.push([]);

      // 1. Executive Metrics
      rows.push(["1. EXECUTIVE PAYOUT METRICS"]);
      rows.push([
        "Metric Name",
        "Volume / Amount",
        "Daily Average",
        "Progression / Share",
      ]);
      rows.push([
        "Total Payout Liability Claimed",
        `₹${analytics.totalPayoutClaimed.toLocaleString("en-IN")}`,
        `₹${analytics.claimedAvg.toLocaleString("en-IN")} / claim`,
        "100.0%",
      ]);
      rows.push([
        "Total Disbursed / Paid",
        `₹${analytics.totalDisbursed.toLocaleString("en-IN")}`,
        `${analytics.paidCountRate}% Paid (${analytics.paidCount} of ${analytics.totalClaimsCount})`,
        `${analytics.payoutRealizationRate}% Realized`,
      ]);
      rows.push([
        "Balance / Pending Payout",
        `₹${(analytics.balanceAmount || analytics.overdueAmount).toLocaleString("en-IN")}`,
        `${analytics.balanceCountRate}% Pending (${analytics.balanceCount || analytics.overdueCount} of ${analytics.totalClaimsCount})`,
        `${analytics.balanceCount || analytics.overdueCount} Claims Pending`,
      ]);
      rows.push([
        "Ready to Pay (Finance Queue)",
        `₹${analytics.readyToPayAmount.toLocaleString("en-IN")}`,
        `${analytics.awaitingFinanceCount} out of ${analytics.balanceCount}`,
        `${analytics.balanceShareReadyToPay}% of Balance`,
      ]);
      rows.push([
        "Unapproved Claims",
        `₹${analytics.claimedAmount.toLocaleString("en-IN")}`,
        `${analytics.requestedCount} out of ${analytics.balanceCount}`,
        `${analytics.balanceShareClaimed}% of Balance`,
      ]);
      rows.push([
        "Unclaimed Links Sent",
        `₹${analytics.linkSentAmount.toLocaleString("en-IN")}`,
        `${analytics.linkSentCount} out of ${analytics.balanceCount}`,
        `${analytics.balanceShareUnclaimed}% of Balance`,
      ]);
      rows.push([
        "Trainers (Total / Paid)",
        `${analytics.totalTrainersCount} (${analytics.trainersPaidCount} Paid, ${analytics.notPaidTotalTrainerCount} Pending)`,
        `${analytics.paidTrainersDailyAvg} / day`,
        `${analytics.paidTrainerRate}% Paid`,
      ]);
      rows.push([
        "Customers (Total / Paid)",
        `${analytics.totalCustomersCount} (${analytics.customersPaidCount} Paid, ${analytics.notPaidTotalCustomerCount} Pending)`,
        `${analytics.paidCustomersDailyAvg} / day`,
        `${analytics.paidCustomerRate}% Paid`,
      ]);
      rows.push([]);

      // 2. Commercial Model & Training Delivery Split
      rows.push(["2. COMMERCIAL MODEL & TRAINING DELIVERY SPLIT"]);
      rows.push([
        "Model / Mode",
        "Count (Claims / Customers)",
        "Total Amount (₹)",
        "Average / Benchmark",
      ]);
      rows.push([
        "Pay Per Head (PPH)",
        analytics.payPerHeadCount,
        `₹${analytics.payPerHeadAmount.toLocaleString("en-IN")}`,
        analytics.payPerHeadCount > 0
          ? `₹${Math.round(analytics.payPerHeadAmount / analytics.payPerHeadCount).toLocaleString("en-IN")} avg`
          : "₹0",
      ]);
      rows.push([
        "Batch Commercial",
        analytics.batchCount,
        `₹${analytics.batchAmount.toLocaleString("en-IN")}`,
        analytics.batchCount > 0
          ? `₹${Math.round(analytics.batchAmount / analytics.batchCount).toLocaleString("en-IN")} avg`
          : "₹0",
      ]);
      rows.push([
        "Online Training",
        analytics.onlineCount,
        `₹${Number(analytics.onlineAmount || 0).toLocaleString("en-IN")}`,
        "14 Days SLA Target",
      ]);
      rows.push([
        "Classroom Training",
        analytics.classroomCount,
        `₹${Number(analytics.classroomAmount || 0).toLocaleString("en-IN")}`,
        "5 Days SLA Target",
      ]);
      rows.push([]);

      // 3. Disbursement Reach & Turnaround (TAT)
      rows.push(["3. DISBURSEMENT REACH & TURNAROUND (TAT)"]);
      rows.push(["Metric", "Count / Value", "Description / SLA Benchmark"]);
      rows.push([
        "Trainers Paid",
        analytics.disbursementPaidTrinerCount,
        "Trainers who have been sent payments",
      ]);
      rows.push([
        "Customers Paid",
        analytics.disbursementPaidCustomerCount,
        "Customers whose trainers payment sent",
      ]);
      rows.push([
        "Amount Distributed",
        `₹${analytics.amountDistributed.toLocaleString("en-IN")}`,
        "Total paid amount disbursed",
      ]);
      rows.push([
        "Average Payout TAT",
        `${analytics.averageDaysTaken || 0} days`,
        "SLA: Online 14 Days / Classroom 5 Days",
      ]);
      rows.push([
        "On-Time Clearance",
        `${analytics.onTimeRate || 0}%`,
        "SLA Compliance Rate",
      ]);
      rows.push([]);

      // 4A. Top Best-Selling Courses Leaderboard (Filtered)
      const csvFilteredCourses = [...(reportCounts?.courseResult || [])].sort(
        (a, b) =>
          (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0) ||
          (Number(b.customer_count) || 0) - (Number(a.customer_count) || 0),
      );
      rows.push(["4A. TOP BEST-SELLING COURSES (FILTERED)"]);
      rows.push([
        "Rank",
        "Course Name",
        "Payments Count",
        "Students Trained",
        "Demand Indicator",
      ]);
      csvFilteredCourses.forEach((c, idx) => {
        const rank = idx + 1;
        rows.push([
          rank,
          c.course_name || "Unknown Course",
          Number(c.payment_count) || 0,
          Number(c.customer_count) || 0,
          rank === 1
            ? "Highest Demand"
            : rank <= 3
              ? "High Demand"
              : "Consistent",
        ]);
      });
      rows.push([]);

      // 4B. Top 10 Company-Wide Best-Selling Courses
      const csvCompanyCourses = [
        ...(reportCounts?.companies_top_10_courses || []),
      ]
        .sort(
          (a, b) =>
            (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0) ||
            (Number(b.customer_count) || 0) - (Number(a.customer_count) || 0),
        )
        .slice(0, 10);
      rows.push(["4B. TOP 10 COMPANY-WIDE BEST-SELLING COURSES"]);
      rows.push([
        "Rank",
        "Course Name",
        "Payments Count",
        "Students Trained",
        "Demand Indicator",
      ]);
      csvCompanyCourses.forEach((c, idx) => {
        const rank = idx + 1;
        rows.push([
          rank,
          c.course_name || "Unknown Course",
          Number(c.payment_count) || 0,
          Number(c.customer_count) || 0,
          rank === 1
            ? "Highest Demand"
            : rank <= 3
              ? "High Demand"
              : "Consistent",
        ]);
      });
      rows.push([]);

      // 5A. Top 10 Trainers Leaderboard (By Disbursed Amount)
      const csvTrainersRaw = Array.isArray(reportCounts?.top_10_trainers)
        ? reportCounts.top_10_trainers
        : [];
      const csvTrainersByAmount = [...csvTrainersRaw]
        .sort(
          (a, b) =>
            (Number(b.paid_amount) || 0) - (Number(a.paid_amount) || 0) ||
            (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0),
        )
        .slice(0, 10);
      rows.push(["5A. TOP 10 TRAINERS LEADERBOARD (BY DISBURSED AMOUNT)"]);
      rows.push([
        "Rank",
        "Trainer Name",
        "Course",
        "Paid Amount (₹)",
        "Payment Count",
        "Performance Badge",
      ]);
      csvTrainersByAmount.forEach((t, idx) => {
        const rank = idx + 1;
        rows.push([
          rank,
          t.trainer_name || "Trainer",
          t.course_name || "Course",
          `₹${(Number(t.paid_amount) || 0).toLocaleString("en-IN")}`,
          Number(t.payment_count) || 0,
          rank === 1
            ? "Top Remuneration"
            : rank <= 3
              ? "Star Trainer"
              : "High Performer",
        ]);
      });
      rows.push([]);

      // 5B. Top 10 Trainers Leaderboard (By Payment Count)
      const csvTrainersByPayments = [...csvTrainersRaw]
        .sort(
          (a, b) =>
            (Number(b.payment_count) || 0) - (Number(a.payment_count) || 0) ||
            (Number(b.paid_amount) || 0) - (Number(a.paid_amount) || 0),
        )
        .slice(0, 10);
      rows.push(["5B. TOP 10 TRAINERS LEADERBOARD (BY PAYMENT COUNT)"]);
      rows.push([
        "Rank",
        "Trainer Name",
        "Course",
        "Paid Amount (₹)",
        "Payment Count",
        "Performance Badge",
      ]);
      csvTrainersByPayments.forEach((t, idx) => {
        const rank = idx + 1;
        rows.push([
          rank,
          t.trainer_name || "Trainer",
          t.course_name || "Course",
          `₹${(Number(t.paid_amount) || 0).toLocaleString("en-IN")}`,
          Number(t.payment_count) || 0,
          rank === 1
            ? "Top Remuneration"
            : rank <= 3
              ? "Star Trainer"
              : "High Performer",
        ]);
      });
      rows.push([]);

      paymentRequests.forEach((req) => {
        rows.push([
          req.trainer_payment_id || req.payment_id || "-",
          req.trainer_name || "-",
          req.status || "-",
          req.commercial_type || "-",
          req.mode_of_training || req.training_mode || "-",
          req.request_amount || req.commercial || req.batch_amount || 0,
          req.paid_amount || "-",
          req.bill_raisedate
            ? moment(req.bill_raisedate).format("DD/MM/YYYY")
            : "-",
          req.paid_date ? moment(req.paid_date).format("DD/MM/YYYY") : "-",
          req.deadline_date
            ? moment(req.deadline_date).format("DD/MM/YYYY")
            : "-",
          req.days_taken_topay ?? "-",
        ]);
      });

      const worksheet = XLSX.utils.aoa_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Trainer Payments");
      const filename = `Trainer_Payments_Report_${getFormattedDateString(selectedDates[0], selectedDates[1])}.csv`;
      XLSX.writeFile(workbook, filename);
      CommonMessage("success", "CSV downloaded successfully!");
    } catch (error) {
      console.error("CSV export error:", error);
      CommonMessage("error", "Failed to export CSV. Please try again.");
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
      <TrainerPaymentDetailsReport
        onBack={onBack}
        onSwitchTab={handleSwitchTab}
        summaryStartAndEndDate={selectedDates}
        initialRegionId={selectedRegionId}
        initialBranchId={selectedBranchId}
      />
    );
  }

  return (
    <div className="presales_report_wrapper">
      {/* ====================================================================
          1. Header & Controls (Screen only - excluded from PDF)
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
          <div className="trainer_payments_header_icon_box">
            <FaMoneyBillWave size={19} />
          </div>
          <div>
            <h1 className="presales_header_title">Trainer Payments Report</h1>
            <p className="presales_header_subtitle">
              Remuneration liabilities, disbursement lifecycles, commercial
              models, and payment turnaround times (TAT)
            </p>
          </div>
        </div>

        {/* Right Header Actions */}
        <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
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
                  <RedoOutlined spin style={{ color: "#0284c7" }} />
                ) : (
                  <FiDownload />
                )}
              </button>
            </Tooltip>
          </Dropdown>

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

      {/* Top-Level Tabs: Summary | Detailed */}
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
          2. Interactive Filter Bar (Screen only - excluded from PDF)
          ==================================================================== */}
      <Row gutter={[12, 8]} style={{ marginTop: "0px" }}>
        <Col xs={24} sm={24} md={24} lg={16} xl={15} xxl={12}>
          <Row gutter={12} align="middle">
            {/* Date Picker */}
            <Col flex="1.5 1 0%">
              <CommonMuiCustomDatePicker
                label="Filter by Bill Raise Date"
                width="100%"
                value={selectedDates}
                onDateChange={(dates) => {
                  setSelectedDates(dates);
                  fetchTrainerPaymentData({ dates });
                }}
              />
            </Col>

            {/* Region Select */}
            <Col flex="1 1 0%">
              <CommonSelectField
                height="33px"
                label="Select Region"
                labelMarginTop="0px"
                labelFontSize="11px"
                options={regionOptions}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedRegionId(val);
                  setSelectedBranchId(null);
                  if (val) {
                    getBranchesData(val);
                  } else {
                    setFilterBranchOptions([]);
                  }
                  fetchTrainerPaymentData({ regionId: val, branchId: null });
                }}
                value={selectedRegionId}
                disableClearable={isRegionDisabled ? true : false}
                disabled={isRegionDisabled}
              />
            </Col>

            {/* Branch Select */}
            <Col flex="1 1 0%">
              <CommonSelectField
                height="33px"
                label="Select Branch"
                labelMarginTop="0px"
                labelFontSize="11px"
                options={filterBranchOptions}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedBranchId(val);
                  fetchTrainerPaymentData({ branchId: val });
                }}
                value={selectedBranchId}
                disableClearable={false}
                disabled={selectedRegionId == 3}
              />
            </Col>
          </Row>
        </Col>
      </Row>

      <Divider className="customer_statusupdate_divider" />

      {/* ====================================================================
          3. Printable Content Area (Captured into PDF)
          ==================================================================== */}
      {isLoading ? (
        <TrainerPaymentReportSkeleton />
      ) : (
        <div
          ref={reportContentRef}
          className={`presales_printable_content ${isExporting ? "is_exporting_pdf" : ""}`}
        >
          {/* Dedicated PDF Export Header Banner */}
          {isExporting && (
            <div className="presales_pdf_export_banner">
              <div
                className="presales_pdf_banner_top"
                style={{ borderBottom: "0px" }}
              >
                <div>
                  <h1 className="presales_pdf_banner_title">
                    ACTE CRM — Trainer Payments Analytics Report
                  </h1>
                  <p className="presales_pdf_banner_subtitle">
                    Comprehensive financial and operational audit on trainer
                    remunerations, disbursement timelines, claim lifecycles, and
                    compliance SLAs.
                  </p>
                </div>
                <div className="presales_pdf_banner_meta">
                  <div>
                    <strong>Date Period:</strong>{" "}
                    {selectedDates?.[0]
                      ? `${moment(selectedDates[0]).format("DD/MM/YYYY")} to ${moment(selectedDates[1]).format("DD/MM/YYYY")}`
                      : "Current Period"}
                  </div>
                  <div>
                    <strong>Generated:</strong>{" "}
                    {moment().format("DD MMM YYYY, hh:mm A")}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ----------------------------------------------------------------
              SECTION 1: Executive Summary (6 Main Financial & Liability Cards)
              ---------------------------------------------------------------- */}
          <div
            className="presales_section_header"
            style={{ marginTop: isExporting ? 20 : 6 }}
          >
            <h2 className="presales_section_title">
              <HiOutlineClipboardDocumentCheck
                style={{ color: "#0284c7" }}
                size={20}
              />{" "}
              Trainer Payment Executive Summary
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#e0f2fe", color: "#0284c7" }}
            >
              Disbursement & Liability KPIs
            </span>
          </div>

          <Row gutter={[16, 16]}>
            {/* Card 1: Total Payout Claimed */}
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
              <div className="presales_stat_card presales_theme_indigo">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Total Payout Claimed</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#4f46e5" }}
                      title={`₹${analytics.totalPayoutClaimed.toLocaleString("en-IN")}`}
                    >
                      ₹{analytics.totalPayoutClaimed.toLocaleString("en-IN")}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiTrendingUp size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge presales_avg_badge"
                    title={`Average per claim: ₹${analytics.totalPayoutClaimed.toLocaleString("en-IN")} / ${analytics.totalPayoutClaimedCount || 0} claims`}
                  >
                    <HiOutlineSparkles size={13} />
                    <span className="presales_avg_label">Average:</span>
                    <strong className="presales_avg_val">
                      ₹{analytics.claimedAvg.toLocaleString("en-IN")}
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title={`${analytics.totalPayoutClaimedCount} total claims`}
                  >
                    {analytics.totalPayoutClaimedCount}{" "}
                    {analytics.totalPayoutClaimedCount === 1
                      ? "claim"
                      : "claims"}
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 2: Total Disbursed (Paid) */}
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
              <div className="presales_stat_card presales_theme_emerald">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">
                      Total Disbursed (Paid)
                    </p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669" }}
                      title={`₹${analytics.totalDisbursed.toLocaleString("en-IN")}`}
                    >
                      ₹{analytics.totalDisbursed.toLocaleString("en-IN")}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiCheckCircle size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge presales_avg_badge"
                    title={`${analytics.paidCountRate}% of claims paid (${analytics.paidCount} of ${analytics.totalClaimsCount}) | Realization Rate: ${analytics.payoutRealizationRate}% (₹${analytics.totalDisbursed.toLocaleString("en-IN")})`}
                  >
                    <FiCheckCircle size={12} />
                    <strong className="presales_avg_val">
                      {analytics.paidCountRate}% Paid
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title={`${analytics.paidCount} payouts cleared`}
                  >
                    {analytics.paidCount}{" "}
                    {analytics.paidCount === 1 ? "payout" : "payouts"}
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 3: Balance / Pending Payout */}
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
              <div className="presales_stat_card presales_theme_rose">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">
                      Balance / Pending Payout
                    </p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#e11d48" }}
                      title={`₹${(analytics.balanceAmount || analytics.overdueAmount).toLocaleString("en-IN")}`}
                    >
                      ₹
                      {(
                        analytics.balanceAmount || analytics.overdueAmount
                      ).toLocaleString("en-IN")}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiAlertTriangle size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge presales_avg_badge"
                    title={`${analytics.balanceCountRate}% of claims pending (${analytics.balanceCount || analytics.overdueCount} of ${analytics.totalClaimsCount}) | Balance Amount: ₹${(analytics.balanceAmount || analytics.overdueAmount).toLocaleString("en-IN")}`}
                  >
                    <FiAlertCircle size={12} />
                    <strong className="presales_avg_val">
                      {analytics.balanceCountRate}% Pending
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title={`${analytics.balanceCount || analytics.overdueCount} pending claims`}
                  >
                    {analytics.balanceCount || analytics.overdueCount} pending
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 4: Ready to Pay */}
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
              <div className="presales_stat_card presales_theme_sky">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Ready to Pay</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#0284c7" }}
                      title={`₹${analytics.readyToPayAmount.toLocaleString("en-IN")}`}
                    >
                      ₹{analytics.readyToPayAmount.toLocaleString("en-IN")}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiClock size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge presales_avg_badge"
                    title={`${analytics.awaitingFinanceCount} approved claims ready to pay out of ${analytics.balanceCount} pending balance claims`}
                  >
                    <FiClock size={12} />
                    <span
                      className="presales_avg_val"
                      style={{ fontWeight: 500, fontSize: "11px" }}
                    >
                      {analytics.awaitingFinanceCount} ready to pay out of{" "}
                      {analytics.balanceCount}
                    </span>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title={`${analytics.balanceShareReadyToPay}% of pending balance`}
                  >
                    {analytics.balanceShareReadyToPay}%
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 5: Unapproved Claims */}
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
              <div className="presales_stat_card presales_theme_violet">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Unapproved Claims</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#7c3aed" }}
                      title={`₹${analytics.claimedAmount.toLocaleString("en-IN")}`}
                    >
                      ₹{analytics.claimedAmount.toLocaleString("en-IN")}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <HiOutlineClipboardDocumentCheck size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge presales_avg_badge"
                    title={`${analytics.requestedCount} claims awaiting approval out of ${analytics.balanceCount} pending balance claims`}
                  >
                    <HiOutlineClipboardDocumentCheck size={13} />
                    <span
                      className="presales_avg_val"
                      style={{ fontWeight: 500, fontSize: "11px" }}
                    >
                      {analytics.requestedCount} claimed out of{" "}
                      {analytics.balanceCount}
                    </span>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title={`${analytics.balanceShareClaimed}% of pending balance`}
                  >
                    {analytics.balanceShareClaimed}%
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 6: Unclaimed Links */}
            <Col xs={24} sm={12} md={12} lg={6} xl={6}>
              <div className="presales_stat_card presales_theme_amber">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Unclaimed Links</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#d97706" }}
                      title={`₹${analytics.linkSentAmount.toLocaleString("en-IN")}`}
                    >
                      ₹{analytics.linkSentAmount.toLocaleString("en-IN")}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiSend size={19} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span
                    className="presales_badge presales_avg_badge"
                    title={`${analytics.linkSentCount} unclaimed links out of ${analytics.balanceCount} pending balance claims`}
                  >
                    <FiSend size={12} />
                    <span
                      className="presales_avg_val"
                      style={{ fontWeight: 500, fontSize: "11px" }}
                    >
                      {analytics.linkSentCount} unclaimed out of{" "}
                      {analytics.balanceCount}
                    </span>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title={`${analytics.balanceShareUnclaimed}% of pending balance`}
                  >
                    {analytics.balanceShareUnclaimed}%
                  </span>
                </div>
              </div>
            </Col>
          </Row>

          {/* Trainers & Customers Card (Down below, looks like Lifecycle section cards, taking half of the screen) */}
          <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
            <Col xs={24} sm={24} md={16} lg={12} xl={12}>
              <div
                className="presales_funnel_container"
                style={{ marginBottom: 0 }}
              >
                <div className="presales_funnel_steps">
                  {/* Step 1: Trainers */}
                  <div className="presales_funnel_step">
                    <div className="presales_funnel_step_header">
                      <p
                        className="presales_funnel_step_label"
                        style={{ color: "#0284c7" }}
                      >
                        TRAINERS
                      </p>
                      <div className="presales_funnel_count_row">
                        <span
                          className="presales_funnel_step_count"
                          title={`${analytics.totalTrainersCount} total trainers (${analytics.trainersPaidCount} paid, ${analytics.notPaidTotalTrainerCount} pending)`}
                        >
                          {analytics.totalTrainersCount.toLocaleString("en-IN")}
                        </span>
                        <span
                          className="presales_funnel_step_rate"
                          style={{ color: "#0284c7" }}
                          title={`${analytics.trainersPaidCount} paid out of ${analytics.totalTrainersCount} (${analytics.paidTrainerRate}%)`}
                        >
                          {analytics.trainersPaidCount} paid (
                          {analytics.paidTrainerRate}%)
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: Customers */}
                  <div className="presales_funnel_step">
                    <div className="presales_funnel_step_header">
                      <p
                        className="presales_funnel_step_label"
                        style={{ color: "#7c3aed" }}
                      >
                        CUSTOMERS
                      </p>
                      <div className="presales_funnel_count_row">
                        <span
                          className="presales_funnel_step_count"
                          title={`${analytics.totalCustomersCount} total customers (${analytics.customersPaidCount} paid, ${analytics.notPaidTotalCustomerCount} pending)`}
                        >
                          {analytics.totalCustomersCount.toLocaleString(
                            "en-IN",
                          )}
                        </span>
                        <span
                          className="presales_funnel_step_rate"
                          style={{ color: "#7c3aed" }}
                          title={`${analytics.customersPaidCount} paid out of ${analytics.totalCustomersCount} (${analytics.paidCustomerRate}%)`}
                        >
                          {analytics.customersPaidCount} paid (
                          {analytics.paidCustomerRate}%)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Col>
          </Row>

          {/* ----------------------------------------------------------------
              SECTION 2: Payment Lifecycle & Disbursement Pipeline (Funnel)
              ---------------------------------------------------------------- */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <TbTargetArrow style={{ color: "#0284c7" }} size={19} /> Payment
              Claim & Disbursement Lifecycle
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#e0f2fe", color: "#0284c7" }}
            >
              5 Key Disbursement Milestones
            </span>
          </div>

          <div className="presales_funnel_container">
            <div className="presales_funnel_steps">
              {/* Funnel Step 1: Link Sent */}
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p
                    className="presales_funnel_step_label"
                    style={{ color: "#d97706" }}
                  >
                    1. LINK SENT
                  </p>
                  <div className="presales_funnel_count_row">
                    <span className="presales_funnel_step_count">
                      {analytics.linksDispatchedCount}
                    </span>
                    <span
                      className="presales_funnel_step_rate"
                      style={{ color: "#d97706" }}
                    >
                      ₹{formatIndianNumber(analytics.linksDispatchedAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <FiArrowRight className="presales_funnel_arrow" />

              {/* Funnel Step 2: Claim Submitted */}
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p
                    className="presales_funnel_step_label"
                    style={{ color: "#7c3aed" }}
                  >
                    2. CLAIM SUBMITTED
                  </p>
                  <div className="presales_funnel_count_row">
                    <span className="presales_funnel_step_count">
                      {analytics.claimSubmittedCount}
                    </span>
                    <span
                      className="presales_funnel_step_rate"
                      style={{ color: "#7c3aed" }}
                    >
                      ₹{formatIndianNumber(analytics.claimSubmittedAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <FiArrowRight className="presales_funnel_arrow" />

              {/* Funnel Step 3: Unapproved Claims */}
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p
                    className="presales_funnel_step_label"
                    style={{ color: "#ea580c" }}
                  >
                    3. Unapproved Claims
                  </p>
                  <div className="presales_funnel_count_row">
                    <span
                      className="presales_funnel_step_count"
                      title={`${analytics.requestedCount} unapproved claims awaiting approval`}
                    >
                      {analytics.requestedCount}
                    </span>
                    <span
                      className="presales_funnel_step_rate"
                      style={{ color: "#ea580c" }}
                      title={`Unapproved Claims: ₹${analytics.claimedAmount.toLocaleString("en-IN")}`}
                    >
                      ₹{analytics.claimedAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>
              </div>

              <FiArrowRight className="presales_funnel_arrow" />

              {/* Funnel Step 4: Approved Claims (Ready to Pay + Paid) */}
              <div className="presales_funnel_step">
                <div className="presales_funnel_step_header">
                  <p
                    className="presales_funnel_step_label"
                    style={{ color: "#0284c7" }}
                  >
                    4. Approved Claims
                  </p>
                  <div className="presales_funnel_count_row">
                    <span
                      className="presales_funnel_step_count"
                      title={`${analytics.approvedClaimsCount} approved claims (${analytics.awaitingFinanceCount} ready to pay + ${analytics.paidCount} paid)`}
                    >
                      {analytics.approvedClaimsCount}
                    </span>
                    <span
                      className="presales_funnel_step_rate"
                      style={{ color: "#0284c7" }}
                      title={`Approved Amount: ₹${formatIndianNumber(analytics.approvedClaimsAmount)} (₹${formatIndianNumber(analytics.readyToPayAmount)} ready to pay + ₹${formatIndianNumber(analytics.totalDisbursed)} paid)`}
                    >
                      ₹{formatIndianNumber(analytics.approvedClaimsAmount)}
                    </span>
                  </div>
                </div>
              </div>

              <FiArrowRight className="presales_funnel_arrow" />

              {/* Funnel Step 5: Disbursed / Paid (Hero Card) */}
              <div className="presales_funnel_step completion_step">
                <div className="presales_funnel_step_header">
                  <p
                    className="presales_funnel_step_label"
                    style={{ color: "#047857" }}
                  >
                    5. ★ DISBURSED (PAID)
                  </p>
                  <div
                    className="presales_funnel_count_row"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <span
                      className="presales_funnel_step_count"
                      style={{
                        color: "#047857",
                        fontSize: 18,
                        fontWeight: 700,
                        lineHeight: 1,
                      }}
                      title={`${analytics.paidCount} payouts cleared`}
                    >
                      {analytics.paidCount}
                    </span>
                    <span
                      className="presales_funnel_step_rate"
                      style={{
                        color: "#047857",
                        fontSize: 12,
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                      }}
                      title={`Disbursed: ₹${formatIndianNumber(analytics.totalDisbursed)}`}
                    >
                      ₹{formatIndianNumber(analytics.totalDisbursed)}
                    </span>
                    <span
                      style={{
                        background: "#dcfce7",
                        color: "#15803d",
                        border: "1px solid #bbf7d0",
                        padding: "2px 7px",
                        borderRadius: 10,
                        fontSize: 11,
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        lineHeight: 1.2,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                      }}
                      title={`Payout Realization Rate: ${analytics.payoutRealizationRate}%`}
                    >
                      <span
                        style={{
                          fontSize: 9.5,
                          fontWeight: 600,
                          color: "#166534",
                        }}
                      >
                        Rate:
                      </span>
                      {analytics.payoutRealizationRate}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ----------------------------------------------------------------
              SECTION 3: Commercial Model & Training Delivery Split
              Combines: Commercial Model Split and Training Delivery Mode
              ---------------------------------------------------------------- */}
          <div className="presales_section_header" style={{ marginTop: 28 }}>
            <h2 className="presales_section_title">
              <TbReportAnalytics style={{ color: "#0284c7" }} size={19} />{" "}
              Commercial Model & Training Delivery Split
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#e0f2fe", color: "#0284c7" }}
            >
              Revenue Framework & Delivery Methods
            </span>
          </div>

          <Row gutter={[16, 16]}>
            {/* Card 1: Commercial Model Split */}
            <Col xs={24} md={12}>
              <div
                className="presales_stat_card"
                style={{ height: "100%", padding: "18px 20px" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <h4
                    style={{
                      margin: 0,
                      fontSize: "14px",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Commercial Model Split
                  </h4>
                  <Tag color="cyan">Models</Tag>
                </div>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 14 }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ color: "#64748b", fontWeight: 500 }}>
                        Pay Per Head (PPH)
                      </span>
                      <strong style={{ color: "#0f172a" }}>
                        ₹{analytics.payPerHeadAmount.toLocaleString("en-IN")} (
                        {analytics.payPerHeadCount} claims)
                      </strong>
                    </div>
                    <Progress
                      percent={
                        analytics.totalPayoutClaimed > 0
                          ? Math.round(
                              (analytics.payPerHeadAmount /
                                analytics.totalPayoutClaimed) *
                                100,
                            )
                          : 0
                      }
                      strokeColor="#0284c7"
                      size="small"
                    />
                  </div>
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ color: "#64748b", fontWeight: 500 }}>
                        Batch Model
                      </span>
                      <strong style={{ color: "#0f172a" }}>
                        ₹{analytics.batchAmount.toLocaleString("en-IN")} (
                        {analytics.batchCount} batches)
                      </strong>
                    </div>
                    <Progress
                      percent={
                        analytics.totalPayoutClaimed > 0
                          ? Math.round(
                              (analytics.batchAmount /
                                analytics.totalPayoutClaimed) *
                                100,
                            )
                          : 0
                      }
                      strokeColor="#7c3aed"
                      size="small"
                    />
                  </div>
                </div>
              </div>
            </Col>

            {/* Card 2: Training Delivery Mode Split */}
            <Col xs={24} md={12}>
              <div
                className="presales_stat_card"
                style={{ height: "100%", padding: "18px 20px" }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 12,
                  }}
                >
                  <h4
                    style={{
                      margin: 0,
                      fontSize: "14px",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Training Delivery Mode
                  </h4>
                  <Tag color="geekblue">Delivery</Tag>
                </div>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 14 }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ color: "#64748b", fontWeight: 500 }}>
                        Online Training
                      </span>
                      <strong style={{ color: "#0f172a" }}>
                        ₹
                        {Number(analytics.onlineAmount || 0).toLocaleString(
                          "en-IN",
                        )}{" "}
                        (
                        {Number(analytics.onlineCount || 0).toLocaleString(
                          "en-IN",
                        )}
                        )
                      </strong>
                    </div>
                    <Progress
                      percent={
                        analytics.onlineAmount + analytics.classroomAmount > 0
                          ? Math.round(
                              (analytics.onlineAmount /
                                (analytics.onlineAmount +
                                  analytics.classroomAmount)) *
                                100,
                            )
                          : analytics.totalPayoutClaimed > 0
                            ? Math.round(
                                (analytics.onlineAmount /
                                  analytics.totalPayoutClaimed) *
                                  100,
                              )
                            : 0
                      }
                      strokeColor="#0284c7"
                      size="small"
                    />
                  </div>
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "12px",
                        marginBottom: 4,
                      }}
                    >
                      <span style={{ color: "#64748b", fontWeight: 500 }}>
                        Classroom Training
                      </span>
                      <strong style={{ color: "#0f172a" }}>
                        ₹
                        {Number(analytics.classroomAmount || 0).toLocaleString(
                          "en-IN",
                        )}{" "}
                        (
                        {Number(analytics.classroomCount || 0).toLocaleString(
                          "en-IN",
                        )}
                        )
                      </strong>
                    </div>
                    <Progress
                      percent={
                        analytics.onlineAmount + analytics.classroomAmount > 0
                          ? Math.round(
                              (analytics.classroomAmount /
                                (analytics.onlineAmount +
                                  analytics.classroomAmount)) *
                                100,
                            )
                          : analytics.totalPayoutClaimed > 0
                            ? Math.round(
                                (analytics.classroomAmount /
                                  analytics.totalPayoutClaimed) *
                                  100,
                              )
                            : 0
                      }
                      strokeColor="#f59e0b"
                      size="small"
                    />
                  </div>
                </div>
              </div>
            </Col>
          </Row>

          {/* ====================================================================
              4. TOP 10 BEST-SELLING COURSES LEADERBOARD (Matching AdmissionReport.jsx)
              ==================================================================== */}
          <div
            className="presales_section_header"
            style={{
              marginTop: 28,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <h2 className="presales_section_title">
                <HiOutlineTrophy style={{ color: "#d97706" }} size={20} />{" "}
                {courseFilterType === "company"
                  ? "Top 10 Company-Wide Best-Selling Courses"
                  : topCourses.length > 10
                    ? "Best-Selling Courses"
                    : "Top 10 Best-Selling Courses"}
              </h2>
              <span className="presales_section_title_badge">
                {courseFilterType === "company"
                  ? "Company-Wide Benchmark"
                  : topCourses.length <= 5
                    ? `Showing ${topCourses.length} Courses`
                    : showAllCourses || isExporting
                      ? `Showing All ${topCourses.length} Courses`
                      : "Showing Top 5 Courses"}
              </span>
            </div>

            {/* Filter Toggle Buttons matching AdmissionReport */}
            <div
              className="postsales_datetype_toggle"
              style={{
                width: "auto",
                padding: "3px 4px",
                background: "#f1f5f9",
                borderRadius: 8,
                display: "inline-flex",
                alignItems: "center",
                gap: 2,
              }}
            >
              <button
                type="button"
                className={`postsales_toggle_btn ${courseFilterType === "courseResult" ? "active" : ""}`}
                onClick={() => {
                  setCourseFilterType("courseResult");
                  setShowAllCourses(false);
                }}
                style={{
                  padding: "4px 12px",
                  fontSize: "11px",
                  borderRadius: 6,
                  fontWeight: courseFilterType === "courseResult" ? 700 : 600,
                  cursor: "pointer",
                }}
              >
                Top 10 Best-Selling Courses
              </button>
              <button
                type="button"
                className={`postsales_toggle_btn ${courseFilterType === "company" ? "active" : ""}`}
                onClick={() => {
                  setCourseFilterType("company");
                  setShowAllCourses(false);
                }}
                style={{
                  padding: "4px 12px",
                  fontSize: "11px",
                  borderRadius: 6,
                  fontWeight: courseFilterType === "company" ? 700 : 600,
                  cursor: "pointer",
                }}
              >
                Top 10 Company-Wide Best-Selling Courses
              </button>
            </div>
          </div>

          {topCourses.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "36px 16px",
                background: "#f8fafc",
                borderRadius: "12px",
                border: "1px dashed #cbd5e1",
                color: "#64748b",
                marginBottom: 16,
              }}
            >
              No course payment data found for the selected criteria.
            </div>
          ) : (
            <Row gutter={[16, 16]}>
              {(showAllCourses || isExporting
                ? topCourses
                : topCourses.slice(0, 5)
              ).map((course) => {
                const rankClass =
                  course.rank === 1
                    ? "rank_1"
                    : course.rank === 2
                      ? "rank_2"
                      : course.rank === 3
                        ? "rank_3"
                        : "rank_standard";

                const cardClass =
                  course.rank === 1
                    ? "top_1"
                    : course.rank === 2
                      ? "top_2"
                      : course.rank === 3
                        ? "top_3"
                        : "";

                const barWidthPercent =
                  (course.payment_count / maxCourseCount) * 100;

                return (
                  <Col xs={24} sm={24} md={12} key={course.id || course.rank}>
                    <div className={`admission_course_card ${cardClass}`}>
                      <div className="admission_course_top_row">
                        <div className="admission_course_left">
                          <div className={`admission_rank_badge ${rankClass}`}>
                            {course.rank <= 3 ? `#${course.rank}` : course.rank}
                          </div>
                          <div className="admission_course_info">
                            <h4
                              className="admission_course_title"
                              title={course.name}
                            >
                              {course.name}
                            </h4>
                          </div>
                        </div>

                        <div className="admission_course_count_box">
                          <span className="admission_course_count">
                            {course.payment_count}
                          </span>
                          <span className="admission_course_count_lbl">
                            Payments
                          </span>
                        </div>
                      </div>

                      {/* Relative Popularity Fill Bar */}
                      <div className="admission_course_progress_track">
                        <div
                          className="admission_course_progress_fill"
                          style={{
                            width: `${barWidthPercent}%`,
                            background:
                              course.rank === 1
                                ? "linear-gradient(90deg, #f59e0b 0%, #d97706 100%)"
                                : course.rank === 2
                                  ? "linear-gradient(90deg, #f97316 0%, #ea580c 100%)"
                                  : course.rank === 3
                                    ? "linear-gradient(90deg, #fb923c 0%, #ea580c 100%)"
                                    : "linear-gradient(90deg, #10b981 0%, #059669 100%)",
                          }}
                        />
                      </div>

                      <div className="admission_course_footer">
                        <span className="admission_course_share_pill">
                          {course.customer_count} Students Trained
                        </span>
                        <span className="admission_demand_pill">
                          {course.demand}
                        </span>
                      </div>
                    </div>
                  </Col>
                );
              })}
            </Row>
          )}

          {topCourses.length > 5 && !isExporting && (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginTop: 18,
                marginBottom: 6,
              }}
            >
              <button
                type="button"
                onClick={() => setShowAllCourses(!showAllCourses)}
                className="admission_show_more_btn"
              >
                {showAllCourses ? (
                  <>
                    Show Less <FiChevronUp size={16} />
                  </>
                ) : (
                  <>
                    Show All {topCourses.length} Courses (
                    {topCourses.length - 5} More) <FiChevronDown size={16} />
                  </>
                )}
              </button>
            </div>
          )}

          {/* ====================================================================
              5. TOP 10 TRAINERS LEADERBOARD
              ==================================================================== */}
          <div
            className="presales_section_header"
            style={{
              marginTop: 28,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <h2 className="presales_section_title">
                <FiUsers style={{ color: "#0284c7" }} size={20} /> Top 10
                Trainers Leaderboard
              </h2>
              <span className="presales_section_title_badge">
                {topTrainersList.length <= 5
                  ? `Showing ${topTrainersList.length} Trainers`
                  : showAllTrainers || isExporting
                    ? `Showing All ${topTrainersList.length} Trainers`
                    : "Showing Top 5 Trainers"}
              </span>
            </div>

            {/* Filter Toggle Buttons matching AdmissionReport */}
            <div
              className="postsales_datetype_toggle"
              style={{
                width: "auto",
                padding: "3px 4px",
                background: "#f1f5f9",
                borderRadius: 8,
                display: "inline-flex",
                alignItems: "center",
                gap: 2,
              }}
            >
              <button
                type="button"
                className={`postsales_toggle_btn ${trainerFilterType === "amount" ? "active" : ""}`}
                onClick={() => {
                  setTrainerFilterType("amount");
                  setShowAllTrainers(false);
                }}
                style={{
                  padding: "4px 12px",
                  fontSize: "11px",
                  borderRadius: 6,
                  fontWeight: trainerFilterType === "amount" ? 700 : 600,
                  cursor: "pointer",
                }}
              >
                By Disbursed Amount
              </button>
              <button
                type="button"
                className={`postsales_toggle_btn ${trainerFilterType === "payments" ? "active" : ""}`}
                onClick={() => {
                  setTrainerFilterType("payments");
                  setShowAllTrainers(false);
                }}
                style={{
                  padding: "4px 12px",
                  fontSize: "11px",
                  borderRadius: 6,
                  fontWeight: trainerFilterType === "payments" ? 700 : 600,
                  cursor: "pointer",
                }}
              >
                By Payment Count
              </button>
            </div>
          </div>

          {topTrainersList.length === 0 ? (
            <div
              style={{
                textAlign: "center",
                padding: "36px 16px",
                background: "#f8fafc",
                borderRadius: "12px",
                border: "1px dashed #cbd5e1",
                color: "#64748b",
                marginBottom: 16,
              }}
            >
              No trainer payout data found for the selected criteria.
            </div>
          ) : (
            <Row gutter={[16, 16]}>
              {(showAllTrainers || isExporting
                ? topTrainersList
                : topTrainersList.slice(0, 5)
              ).map((trainer) => {
                const rankClass =
                  trainer.rank === 1
                    ? "rank_1"
                    : trainer.rank === 2
                      ? "rank_2"
                      : trainer.rank === 3
                        ? "rank_3"
                        : "rank_standard";

                const cardClass =
                  trainer.rank === 1
                    ? "top_1"
                    : trainer.rank === 2
                      ? "top_2"
                      : trainer.rank === 3
                        ? "top_3"
                        : "";

                const metricVal =
                  trainerFilterType === "payments"
                    ? trainer.payment_count
                    : trainer.paid_amount;
                const barWidthPercent = (metricVal / maxTrainerMetric) * 100;

                return (
                  <Col xs={24} sm={24} md={12} key={trainer.id || trainer.rank}>
                    <div className={`admission_course_card ${cardClass}`}>
                      <div className="admission_course_top_row">
                        <div className="admission_course_left">
                          <div className={`admission_rank_badge ${rankClass}`}>
                            {trainer.rank <= 3
                              ? `#${trainer.rank}`
                              : trainer.rank}
                          </div>
                          <div className="admission_course_info">
                            <h4
                              className="admission_course_title"
                              title={trainer.trainer_name}
                            >
                              {trainer.trainer_name}
                            </h4>
                            <span
                              style={{
                                fontSize: "11px",
                                color: "#64748b",
                                fontWeight: 500,
                              }}
                            >
                              {trainer.course_name}
                            </span>
                          </div>
                        </div>

                        <div className="admission_course_count_box">
                          <span
                            className="admission_course_count"
                            style={{
                              color: "#059669",
                              fontSize: "15px",
                              fontWeight: 700,
                            }}
                          >
                            ₹
                            {Number(trainer.paid_amount).toLocaleString(
                              "en-IN",
                            )}
                          </span>
                          <span className="admission_course_count_lbl">
                            Disbursed
                          </span>
                        </div>
                      </div>

                      {/* Relative Popularity Fill Bar */}
                      <div className="admission_course_progress_track">
                        <div
                          className="admission_course_progress_fill"
                          style={{
                            width: `${barWidthPercent}%`,
                            background:
                              trainer.rank === 1
                                ? "linear-gradient(90deg, #0284c7 0%, #0369a1 100%)"
                                : trainer.rank === 2
                                  ? "linear-gradient(90deg, #0ea5e9 0%, #0284c7 100%)"
                                  : trainer.rank === 3
                                    ? "linear-gradient(90deg, #38bdf8 0%, #0284c7 100%)"
                                    : "linear-gradient(90deg, #10b981 0%, #059669 100%)",
                          }}
                        />
                      </div>

                      <div className="admission_course_footer">
                        <span className="admission_course_share_pill">
                          {trainer.payment_count}{" "}
                          {trainer.payment_count === 1 ? "Payment" : "Payments"}{" "}
                          Claimed
                        </span>
                        <span className="admission_demand_pill">
                          {trainer.demand}
                        </span>
                      </div>
                    </div>
                  </Col>
                );
              })}
            </Row>
          )}

          {topTrainersList.length > 5 && !isExporting && (
            <div
              style={{
                display: "flex",
                justifyContent: "center",
                marginTop: 18,
                marginBottom: 6,
              }}
            >
              <button
                type="button"
                onClick={() => setShowAllTrainers(!showAllTrainers)}
                className="admission_show_more_btn"
              >
                {showAllTrainers ? (
                  <>
                    Show Less <FiChevronUp size={16} />
                  </>
                ) : (
                  <>
                    Show All {topTrainersList.length} Trainers (
                    {topTrainersList.length - 5} More){" "}
                    <FiChevronDown size={16} />
                  </>
                )}
              </button>
            </div>
          )}

          {/* ----------------------------------------------------------------
              SECTION 6: Disbursement Reach & Turnaround (TAT) - Very Bottom
              Combines: Trainers Paid, Customers Paid, Amount Distributed,
              and Disbursement Turnaround (TAT) with SLA targets
              ---------------------------------------------------------------- */}
          <div className="presales_section_header" style={{ marginTop: 26 }}>
            <h2 className="presales_section_title">
              <FiUsers style={{ color: "#0284c7" }} size={19} /> Disbursement
              Reach & Turnaround (TAT)
            </h2>
            <span
              className="presales_section_title_badge"
              style={{ background: "#e0f2fe", color: "#0284c7" }}
            >
              Beneficiary Volume & SLA Performance
            </span>
          </div>

          <Row gutter={[16, 16]} style={{ marginBottom: 28 }}>
            {/* Card 1: Trainers Paid */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_sky">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Trainers Paid</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#0284c7" }}
                      title={`${analytics.disbursementPaidTrinerCount} trainers paid`}
                    >
                      {analytics.disbursementPaidTrinerCount.toLocaleString(
                        "en-IN",
                      )}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <HiOutlineAcademicCap size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiCheckCircle size={12} />
                    <span className="presales_avg_label">Paid:</span>
                    <strong className="presales_avg_val">
                      {analytics.disbursementPaidTrinerCount}
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title="send payment for how many trainers"
                  >
                    Trainers Paid
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 2: Customers Paid */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_violet">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Customers Paid</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#7c3aed" }}
                      title={`${analytics.disbursementPaidCustomerCount} customers`}
                    >
                      {analytics.disbursementPaidCustomerCount.toLocaleString(
                        "en-IN",
                      )}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FiUsers size={20} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <HiOutlineSparkles size={12} />
                    <span className="presales_avg_label">Coverage:</span>
                    <strong className="presales_avg_val">
                      {analytics.disbursementPaidCustomerCount}
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title="this customers trainers payment sent"
                  >
                    Customers Paid
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 3: Amount Distributed */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div className="presales_stat_card presales_theme_emerald">
                <div className="presales_card_top">
                  <div>
                    <p className="presales_stat_label">Amount Distributed</p>
                    <h3
                      className="presales_stat_value"
                      style={{ color: "#059669" }}
                      title={`₹${analytics.amountDistributed.toLocaleString("en-IN")}`}
                    >
                      ₹{analytics.amountDistributed.toLocaleString("en-IN")}
                    </h3>
                  </div>
                  <div className="presales_stat_icon_wrapper">
                    <FaRupeeSign size={18} />
                  </div>
                </div>
                <div className="presales_card_bottom">
                  <span className="presales_badge presales_avg_badge">
                    <FiCheckCircle size={12} />
                    <span className="presales_avg_label">Daily Avg:</span>
                    <strong className="presales_avg_val">
                      ₹
                      {analytics.amountDistributedDailyAvg.toLocaleString(
                        "en-IN",
                      )}
                    </strong>
                  </span>
                  <span
                    className="presales_stat_subtext"
                    title="total paid amount"
                  >
                    Total Disbursed
                  </span>
                </div>
              </div>
            </Col>

            {/* Card 4: Disbursement Turnaround (TAT) */}
            <Col xs={24} sm={12} md={12} lg={6}>
              <div
                className="presales_stat_card"
                style={{ padding: "16px 12px" }}
              >
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 10,
                    }}
                  >
                    <h4
                      style={{
                        margin: 0,
                        fontSize: "14px",
                        fontWeight: 700,
                        color: "#0f172a",
                      }}
                    >
                      Disbursement TAT
                    </h4>
                    <Tag
                      color={"green"}
                      style={{
                        margin: 0,
                        borderRadius: 10,
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      SLA Health
                    </Tag>
                  </div>
                  <Row gutter={8} align="middle">
                    <Col span={12}>
                      <p
                        className="presales_stat_label"
                        style={{ margin: 0, fontSize: "11px" }}
                      >
                        Avg Payout TAT
                      </p>
                      <h3
                        className="presales_stat_value"
                        style={{
                          margin: 0,
                          marginTop: 6,
                          fontSize: "20px",
                          color: "#0f172a",
                        }}
                      >
                        {analytics.averageDaysTaken || 0}{" "}
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 500,
                            color: "#64748b",
                          }}
                        >
                          days
                        </span>
                      </h3>
                    </Col>
                    <Col span={12}>
                      <p
                        className="presales_stat_label"
                        style={{ margin: 0, fontSize: "11px" }}
                      >
                        On-Time Clearance
                      </p>
                      <h3
                        className="presales_stat_value"
                        style={{
                          margin: 0,
                          marginTop: 6,
                          fontSize: "18px",
                          color: "#059669",
                        }}
                      >
                        {analytics.onTimeRate || 0}%
                      </h3>
                    </Col>
                  </Row>
                </div>

                <div className="presales_card_bottom">
                  <span
                    className="presales_badge"
                    style={{
                      background: "#f0f9ff",
                      color: "#0369a1",
                      border: "1px solid #bae6fd",
                      fontSize: "11px",
                    }}
                    title="Online Training SLA Target: 14 Days"
                  >
                    <span style={{ color: "#0284c7" }}>Online:</span>
                    <strong>14 Days</strong>
                  </span>
                  <span
                    className="presales_badge"
                    style={{
                      background: "#fffbeb",
                      color: "#b45309",
                      border: "1px solid #fde68a",
                      fontSize: "11px",
                    }}
                    title="Classroom Training SLA Target: 5 Days"
                  >
                    <span style={{ color: "#d97706" }}>Classroom:</span>
                    <strong>5 Days</strong>
                  </span>
                </div>
              </div>
            </Col>
          </Row>
        </div>
      )}

      {/* Dedicated Off-Screen High-Resolution Table-Based PDF Export Container */}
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
          <TrainerPaymentPdfExportTemplate
            analytics={analytics}
            reportCounts={reportCounts}
            selectedDates={selectedDates}
            selectedRegionId={selectedRegionId}
            selectedBranchId={selectedBranchId}
            regionOptions={regionOptions}
            filterBranchOptions={filterBranchOptions}
          />
        )}
      </div>
    </div>
  );
}
