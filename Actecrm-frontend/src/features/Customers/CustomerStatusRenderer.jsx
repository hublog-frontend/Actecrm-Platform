import React, { useState } from "react";
import { Button, Tooltip } from "antd";
import { FaRegCopy, FaCheck } from "react-icons/fa6";
import { CommonMessage } from "../Common/CommonMessage";
import "./styles.css";

export const CopyFormLink = ({ record = {} }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e) => {
    e?.stopPropagation?.();
    const link = `${import.meta.env.VITE_EMAIL_URL}/customer-registration/${record?.id}`;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(link);
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = link;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
    }
    CommonMessage("success", "Link Copied");
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
    }, 2000);
  };

  return (
    <Tooltip
      placement="top"
      title={copied ? "Link Copied!" : "Copy form link"}
      trigger={["hover"]}
    >
      <span
        onClick={handleCopy}
        style={{
          cursor: "pointer",
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          lineHeight: 1,
        }}
      >
        {copied ? (
          <FaCheck
            size={14}
            color="#16a34a"
            className="customers_formlink_copybutton"
          />
        ) : (
          <FaRegCopy size={14} className="customers_formlink_copybutton" />
        )}
      </span>
    </Tooltip>
  );
};

const CustomerStatusRenderer = ({
  text,
  record = {},
  classPercent,
  showCopy = true,
}) => {
  if (text === "Form Pending") {
    if (!showCopy) {
      return (
        <Button className="customers_status_formpending_button">{text}</Button>
      );
    }
    return (
      <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
        <Button className="customers_status_formpending_button">{text}</Button>
        <CopyFormLink record={record} />
      </div>
    );
  }

  if (text === "Refunded") {
    return (
      <Button className="customers_status_formpending_button">{text}</Button>
    );
  }

  if (text === "Payment Rejected") {
    return (
      <Button className="trainers_rejected_button">Payment Rejected</Button>
    );
  }

  if (text === "Awaiting Finance") {
    return (
      <Button className="customers_status_awaitfinance_button">
        Payment Verify
      </Button>
    );
  }

  if (
    text === "Awaiting Verify" ||
    text === "Hold" ||
    text === "Refund Ready to Pay"
  ) {
    return (
      <Button className="customers_status_awaitverify_button">
        {text === "Refund Ready to Pay" ? "Ready for Refund" : text}
      </Button>
    );
  }

  if (text === "Awaiting Trainer") {
    return (
      <Button className="customers_status_awaittrainer_button">{text}</Button>
    );
  }

  if (text === "Awaiting Trainer Verify") {
    return (
      <Button className="customers_status_awaittrainerverify_button">
        {text}
      </Button>
    );
  }

  if (text === "Trainer Approval") {
    return (
      <Button className="customers_status_trainerapproval_button">
        {text}
      </Button>
    );
  }

  if (text === "Awaiting Class" || text === "Refund Request") {
    return (
      <Button className="customers_status_awaitingclass_button">
        {text === "Refund Request" ? "Refund Requested" : text}
      </Button>
    );
  }

  if (text === "Class Scheduled") {
    return (
      <Button className="customers_status_classscheduled_button">{text}</Button>
    );
  }

  if (text === "Passedout process") {
    return (
      <Button className="customers_status_awaitfeedback_button">{text}</Button>
    );
  }

  if (text === "Completed" || text === "Videos Given") {
    return (
      <Button className="customers_status_completed_button">
        {text === "Completed" ? "Course Completed" : "Videos Sent"}
      </Button>
    );
  }

  if (
    [
      "Rejected",
      "REJECTED",
      "Payment Rejected",
      "Trainer Rejected",
      "Approval Rejected",
      "Escalated",
      "Partially Closed",
      "Discontinued",
      "Refund",
    ].includes(text)
  ) {
    return <Button className="trainers_rejected_button">{text}</Button>;
  }

  if (text === "Demo Completed") {
    return (
      <Button className="customers_status_classgoing_button">Only Demo</Button>
    );
  }

  if (text === "Class Going") {
    return (
      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
        <Button className="customers_status_classgoing_button">{text}</Button>

        <p className="customer_classgoing_percentage" style={{ flexShrink: 0 }}>
          {`${parseFloat(classPercent)}%`}
        </p>
      </div>
    );
  }

  return <p style={{ marginLeft: "6px" }}>-</p>;
};

export default CustomerStatusRenderer;
