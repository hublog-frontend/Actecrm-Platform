import React, { useEffect, useState } from "react";
import "../Admissions/styles.css";
import { Drawer, Row, Col, Rate, Divider, Checkbox, Button } from "antd";
import moment from "moment";
import { FaRegCircleUser } from "react-icons/fa6";
import { FaWhatsapp } from "react-icons/fa";
import {
  MdOutlineEmail,
  MdOutlineDateRange,
  MdEventNote,
} from "react-icons/md";
import { IoCallOutline, IoLocationOutline } from "react-icons/io5";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import CommonAvatar from "../Common/CommonAvatar";
import CommonSelectField from "../Common/CommonSelectField";
import CommonNxtFollowupDatePicker from "../Common/CommonNxtFollowupDatePicker";
import CommonMuiDateTimePicker from "../Common/CommonMuiDateTimePicker";
import CommonTextArea from "../Common/CommonTextArea";
import CommonSpinner from "../Common/CommonSpinner";
import {
  selectValidator,
  addressValidator,
  formatToBackendIST,
} from "../Common/Validation";
import { moveToInterested, updateFollowUp } from "../ApiService/action";
import { CommonMessage } from "../Common/CommonMessage";

export default function FollowUpDrawerForm({
  isOpen,
  onClose,
  leadDetails,
  commentsHistory = [],
  leadId,
  leadHistoryId,
  onUpdateSuccess,
  handlePrevious,
  handleNext,
  currentIndex,
  totalItems,
  is_moveto_interested = false,
}) {
  const [communicationStatus, setCommunicationStatus] = useState(null);
  const [communicationStatusError, setCommunicationStatusError] = useState("");
  const [contactMode, setContactMode] = useState(null);
  const [contactModeError, setContactModeError] = useState("");
  const [responseStatus, setResponseStatus] = useState(null);
  const [responseStatusError, setResponseStatusError] = useState(null);
  const [followupType, setFollowupType] = useState(null);
  const [followupTypeError, setFollowupTypeError] = useState("");
  const [counsel, setCounsel] = useState(leadDetails?.counsel || "Not Given");
  const [counselType, setCounselType] = useState(
    leadDetails?.counsel_type || null,
  );
  const [counselTypeError, setCounselTypeError] = useState("");
  const [nxtFollowupDate, setNxtFollowupDate] = useState(null);
  const [nxtFollowupDateError, setNxtFollowupDateError] = useState("");
  const [nextFollowupTime, setNextFollowupTime] = useState(null);
  const [interestRate, setInterestRate] = useState(1);
  const [addTodayFollowup, setAddTodayFollowup] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [newCommentError, setNewCommentError] = useState("");
  const [validationTrigger, setValidationTrigger] = useState(false);
  const [buttonLoading, setButtonLoading] = useState(false);

  const communicationStatusOptions = [
    { id: 1, name: "Communicated" },
    { id: 2, name: "Not-Communicated" },
  ];

  const showCounselOption = leadDetails?.counsel !== "Given";

  useEffect(() => {
    if (isOpen) {
      setCounsel(leadDetails?.counsel || "Not Given");
      setCounselType(leadDetails?.counsel_type || null);
      setCounselTypeError("");
    }
  }, [isOpen, leadDetails]);

  const formReset = () => {
    setCommunicationStatus(null);
    setCommunicationStatusError("");
    setContactMode(null);
    setContactModeError("");
    setResponseStatus(null);
    setResponseStatusError("");
    setFollowupType(null);
    setFollowupTypeError("");
    setCounsel(leadDetails?.counsel || "Not Given");
    setCounselType(leadDetails?.counsel_type || null);
    setCounselTypeError("");
    setNxtFollowupDate(null);
    setNxtFollowupDateError("");
    setNextFollowupTime(null);
    setInterestRate(1);
    setAddTodayFollowup(false);
    setNewComment("");
    setNewCommentError("");
    setValidationTrigger(false);
    setButtonLoading(false);
    onClose();
  };

  const handleUpdateFollowUp = async () => {
    setValidationTrigger(true);
    const communicationStatusValidate = selectValidator(communicationStatus);
    const contactModeValidate = selectValidator(contactMode);
    const responseStatusValidate = selectValidator(responseStatus);
    const followupTypeValidate = selectValidator(followupType);
    const counselTypeValidate =
      showCounselOption && counsel === "Given"
        ? selectValidator(counselType)
        : "";
    const nxtFollowdateValidate =
      followupType == 2 || followupType == null || followupType === ""
        ? ""
        : selectValidator(nxtFollowupDate);
    const commentValidate = addressValidator(newComment);

    setCommunicationStatusError(communicationStatusValidate);
    setContactModeError(contactModeValidate);
    setResponseStatusError(responseStatusValidate);
    setFollowupTypeError(followupTypeValidate);
    setCounselTypeError(counselTypeValidate);
    setNxtFollowupDateError(nxtFollowdateValidate);
    setNewCommentError(commentValidate);

    if (
      communicationStatusValidate ||
      contactModeValidate ||
      responseStatusValidate ||
      followupTypeValidate ||
      counselTypeValidate ||
      nxtFollowdateValidate ||
      commentValidate
    )
      return;

    setButtonLoading(true);
    const getloginUserDetails = localStorage.getItem("loginUserDetails");
    const converAsJson = getloginUserDetails
      ? JSON.parse(getloginUserDetails)
      : null;

    if (is_moveto_interested) {
      const moveto_interested_payload = {
        lead_id: leadId,
        next_follow_up_date: nxtFollowupDate
          ? formatToBackendIST(nxtFollowupDate)
          : null,
        lead_action_id: followupType,
        comments: newComment,
        communication_status: communicationStatus,
        contact_mode: contactMode,
        response_status: responseStatus,
        interest_rate: interestRate,
        updated_by:
          converAsJson && converAsJson.user_id ? converAsJson.user_id : 0,
        updated_date: formatToBackendIST(new Date()),
      };

      console.log("move to interested payload", moveto_interested_payload);
      try {
        await moveToInterested(moveto_interested_payload);
        CommonMessage("success", "Lead has been moved to Hot successfully");
        setTimeout(() => {
          if (onUpdateSuccess) onUpdateSuccess();
          formReset();
        }, 300);
      } catch (error) {
        setButtonLoading(false);
        console.log("update follow up error", error);
        CommonMessage(
          "error",
          error?.response?.data?.message ||
            "Something went wrong. Try again later",
        );
      }
    } else {
      const payload = {
        lead_history_id: leadHistoryId,
        is_today_followup: addTodayFollowup
          ? formatToBackendIST(new Date())
          : null,
        next_follow_up_date: nxtFollowupDate
          ? formatToBackendIST(nxtFollowupDate)
          : null,
        lead_status_id: followupType,
        lead_id: leadId,
        communication_status: communicationStatus,
        contact_mode: contactMode,
        response_status: responseStatus,
        ...(showCounselOption
          ? {
              counsel,
              counsel_type: counsel === "Given" ? counselType : null,
            }
          : {}),
        next_follow_up_time: nextFollowupTime
          ? formatToBackendIST(nextFollowupTime)
          : null,
        interest_rate: interestRate,
        comments: newComment,
        updated_by:
          converAsJson && converAsJson.user_id ? converAsJson.user_id : 0,
        updated_date: formatToBackendIST(new Date()),
      };
      console.log("update followup payload", payload);
      try {
        await updateFollowUp(payload);
        CommonMessage("success", "Updated");
        setTimeout(() => {
          if (onUpdateSuccess) onUpdateSuccess();
          formReset();
        }, 300);
      } catch (error) {
        setButtonLoading(false);
        console.log("update follow up error", error);
        CommonMessage(
          "error",
          error?.response?.data?.message ||
            "Something went wrong. Try again later",
        );
      }
    }
  };

  return (
    <Drawer
      title={is_moveto_interested ? "Move to Interested" : "Lead Follow-Up"}
      open={isOpen}
      onClose={formReset}
      width="52%"
      style={{ position: "relative", paddingBottom: "65px" }}
      className="customer_statusupdate_drawer"
      destroyOnClose={true}
    >
      <p
        className="leadfollowup_leaddetails_heading"
        id="leadfollowup_leaddetails_heading"
      >
        Lead Details
      </p>
      <Row gutter={16} style={{ padding: "0px 0px 0px 24px" }}>
        <Col span={12}>
          <Row>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <FaRegCircleUser size={15} color="gray" />
                <p className="customerdetails_rowheading">Name</p>
              </div>
            </Col>
            <Col span={12}>
              <EllipsisTooltip
                text={leadDetails && leadDetails.name ? leadDetails.name : "-"}
                smallText={true}
              />
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <MdOutlineEmail size={15} color="gray" />
                <p className="customerdetails_rowheading">Email</p>
              </div>
            </Col>
            <Col span={12}>
              <EllipsisTooltip
                text={
                  leadDetails && leadDetails.email ? leadDetails.email : "-"
                }
                smallText={true}
              />
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <IoCallOutline size={15} color="gray" />
                <p className="customerdetails_rowheading">Mobile</p>
              </div>
            </Col>
            <Col span={12}>
              <p className="customerdetails_text">
                {leadDetails && leadDetails.phone ? leadDetails.phone : "-"}
              </p>
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <FaWhatsapp size={15} color="gray" />
                <p className="customerdetails_rowheading">Whatsapp</p>
              </div>
            </Col>
            <Col span={12}>
              <p className="customerdetails_text">
                {leadDetails && leadDetails.whatsapp
                  ? leadDetails.whatsapp
                  : "-"}
              </p>
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <IoLocationOutline size={15} color="gray" />
                <p className="customerdetails_rowheading">Area</p>
              </div>
            </Col>
            <Col span={12}>
              <p className="customerdetails_text">
                {leadDetails && leadDetails.area_id ? leadDetails.area_id : "-"}
              </p>
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <MdOutlineDateRange size={15} color="gray" />
                <p className="customerdetails_rowheading">Next Followup</p>
              </div>
            </Col>
            <Col span={12}>
              <p className="customerdetails_text">
                {leadDetails && leadDetails.next_follow_up_date
                  ? moment(leadDetails.next_follow_up_date).format("DD/MM/YYYY")
                  : "-"}
              </p>
            </Col>
          </Row>
        </Col>

        <Col span={12}>
          <Row>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <p className="customerdetails_rowheading">Course</p>
              </div>
            </Col>
            <Col span={12}>
              <EllipsisTooltip
                text={
                  leadDetails && leadDetails.primary_course
                    ? leadDetails.primary_course
                    : "-"
                }
                smallText={true}
              />
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <p className="customerdetails_rowheading">Course Fees</p>
              </div>
            </Col>
            <Col span={12}>
              <p
                className="customerdetails_text"
                style={{ color: "#333", fontWeight: 700 }}
              >
                {leadDetails && leadDetails.primary_fees
                  ? "₹" + leadDetails.primary_fees
                  : "-"}
              </p>
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <p className="customerdetails_rowheading">Branch</p>
              </div>
            </Col>
            <Col span={12}>
              <EllipsisTooltip
                text={
                  leadDetails && leadDetails.branch_name
                    ? leadDetails.branch_name
                    : "-"
                }
                smallText={true}
              />
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <p className="customerdetails_rowheading">Batch Track</p>
              </div>
            </Col>
            <Col span={12}>
              <p className="customerdetails_text">
                {leadDetails && leadDetails.batch_track
                  ? leadDetails.batch_track
                  : "-"}
              </p>
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <p className="customerdetails_rowheading">Lead Status</p>
              </div>
            </Col>
            <Col span={12}>
              <p className="customerdetails_text">
                {leadDetails && leadDetails.lead_status
                  ? leadDetails.lead_status
                  : "-"}
              </p>
            </Col>
          </Row>

          <Row style={{ marginTop: "12px" }}>
            <Col span={12}>
              <div className="customerdetails_rowheadingContainer">
                <p className="customerdetails_rowheading">Lead Executive</p>
              </div>
            </Col>
            <Col span={12}>
              <EllipsisTooltip
                text={`${
                  leadDetails && leadDetails.lead_assigned_to_id
                    ? leadDetails.lead_assigned_to_id
                    : "-"
                } (${
                  leadDetails && leadDetails.lead_assigned_to_name
                    ? leadDetails.lead_assigned_to_name
                    : "-"
                })`}
                smallText={true}
              />
            </Col>
          </Row>
        </Col>
      </Row>
      <Divider className="customer_statusupdate_divider" />
      <div className="customer_statusupdate_adddetailsContainer">
        <p className="customer_statusupdate_adddetails_heading">
          Follow-Up History
        </p>

        {commentsHistory.length >= 1 ? (
          <div
            className="leadmanager_comments_maincontainer"
            style={{
              position: "relative",
              padding: "16px 12px",
              display: "flex",
              flexDirection: "column",
              gap: "24px",
            }}
          >
            {/* The vertical timeline track */}
            <div
              style={{
                position: "absolute",
                top: "32px",
                bottom: "32px",
                left: "27px",
                width: "2px",
                backgroundColor: "#e2e8f0",
                zIndex: 0,
              }}
            ></div>

            {[...commentsHistory]
              .sort(
                (a, b) =>
                  new Date(b.updated_date || b.created_date) -
                  new Date(a.updated_date || a.created_date),
              )
              .map((item, index) => {
                const statusColors = {
                  "Sales Ready": "#dc2626",
                  "Highly Interested": "#f97316",
                  Interested: "#eab308",
                  Exploring: "#3b82f6",
                  "Not Responding": "#4b5563",
                  "Not Interested": "#991b1b",
                };
                const baseColor =
                  statusColors[item.lead_action_name] || "#4338ca";

                return (
                  <div
                    key={index}
                    style={{
                      display: "flex",
                      gap: "16px",
                      position: "relative",
                      zIndex: 1,
                    }}
                  >
                    <div
                      style={{
                        flex: 1,
                        border: "1px solid #f1f5f9",
                        borderRadius: "12px",
                        padding: "16px",
                        background: "#fff",
                        boxShadow:
                          "0 4px 6px -1px rgba(0,0,0,0.05), 0 2px 4px -1px rgba(0,0,0,0.03)",
                        position: "relative",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          marginBottom: "12px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                          }}
                        >
                          <div
                            style={{
                              flexShrink: 0,
                              background: "#fff",
                              borderRadius: "50%",
                              boxShadow: "0 0 0 4px #fff",
                            }}
                          >
                            <CommonAvatar
                              itemName={item.user_name || "Unknown"}
                              avatarSize={32}
                            />
                          </div>
                          <div>
                            <p
                              style={{
                                margin: 0,
                                fontWeight: 600,
                                fontSize: "13px",
                                color: "#1e293b",
                              }}
                            >
                              {item.user_name
                                ? `${item.updated_by} - ${item.user_name}`
                                : "-"}
                            </p>
                            <p
                              style={{
                                margin: 0,
                                fontSize: "11px",
                                color: "#64748b",
                                fontWeight: 500,
                              }}
                            >
                              {item.updated_date
                                ? moment(item.updated_date).format(
                                    "MMM DD, YYYY hh:mm A",
                                  )
                                : item.created_date
                                  ? moment(item.created_date).format(
                                      "MMM DD, YYYY hh:mm A",
                                    )
                                  : "-"}
                            </p>
                          </div>
                        </div>
                        {item.lead_action_name && (
                          <div
                            style={{
                              background:
                                item.lead_action_name === "Not Interested"
                                  ? "#fef2f2"
                                  : `${baseColor}1A`,
                              color: baseColor,
                              border:
                                item.lead_action_name === "Not Interested"
                                  ? "1px solid #fecaca"
                                  : `1px solid ${baseColor}`,
                              padding: "4px 10px",
                              borderRadius: "20px",
                              fontSize: "11px",
                              fontWeight: 600,
                            }}
                          >
                            {item.lead_action_name}
                          </div>
                        )}
                      </div>

                      <div
                        style={{
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "12px",
                          marginBottom: "12px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            alignItems: "center",
                          }}
                        >
                          <span className="viewlead_followup_history_sublabel">
                            Communication:
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              background: item.communication_status_name
                                ? "#dcfce7"
                                : "#f1f5f9",
                              color: item.communication_status_name
                                ? "#166534"
                                : "#334155",
                              padding: "2px 8px",
                              borderRadius: "4px",
                            }}
                          >
                            {item.communication_status_name || "-"}
                          </span>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            alignItems: "center",
                          }}
                        >
                          <span className="viewlead_followup_history_sublabel">
                            Mode:
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              background: item.contact_mode_name
                                ? "#fef3c7"
                                : "#f1f5f9",
                              color: item.contact_mode_name
                                ? "#92400e"
                                : "#334155",
                              padding: "2px 8px",
                              borderRadius: "4px",
                            }}
                          >
                            {item.contact_mode_name || "-"}
                          </span>
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            alignItems: "center",
                          }}
                        >
                          <span className="viewlead_followup_history_sublabel">
                            Interest Rate:
                          </span>
                          <Rate
                            disabled
                            value={item.interest_rate || 0}
                            style={{ fontSize: "12px", color: "#f59e0b" }}
                          />
                        </div>

                        <div
                          style={{
                            display: "flex",
                            gap: "6px",
                            alignItems: "center",
                          }}
                        >
                          <span className="viewlead_followup_history_sublabel">
                            Response Status:
                          </span>
                          <span
                            style={{
                              fontSize: "11px",
                              background:
                                item.response_status === "Received"
                                  ? "#dcfce7"
                                  : item.response_status === "Not-Received"
                                    ? "#fee2e2"
                                    : "#f1f5f9",
                              color:
                                item.response_status === "Received"
                                  ? "#166534"
                                  : item.response_status === "Not-Received"
                                    ? "#991b1b"
                                    : "#334155",
                              padding: "2px 8px",
                              borderRadius: "4px",
                            }}
                          >
                            {item.response_status || "-"}
                          </span>
                        </div>

                        {item.next_follow_up_date &&
                          item.next_follow_up_date !== "0001-01-01T00:00:00" &&
                          !item.next_follow_up_date.startsWith("0001") && (
                            <div className="viewlead_next_follow_up_container">
                              <span className="viewlead_followup_history_sublabel">
                                Next Follow Up:
                              </span>
                              <span className="viewlead_next_follow_up_value">
                                <MdEventNote size={12} />
                                {moment(item.next_follow_up_date).format(
                                  "MMM DD, YYYY",
                                )}
                                {item.next_followup_time &&
                                  item.next_followup_time !==
                                    "0001-01-01T00:00:00" &&
                                  !item.next_followup_time.startsWith(
                                    "0001",
                                  ) && (
                                    <span style={{ marginLeft: "2px" }}>
                                      {moment(
                                        item.next_followup_time,
                                        "HH:mm:ss",
                                      ).format("hh:mm A") !== "Invalid date"
                                        ? moment(
                                            item.next_followup_time,
                                            "HH:mm:ss",
                                          ).format("hh:mm A")
                                        : moment(
                                            item.next_followup_time,
                                          ).format("hh:mm A")}
                                    </span>
                                  )}
                              </span>
                            </div>
                          )}
                      </div>

                      {item.comments && (
                        <div
                          style={{
                            fontSize: "13px",
                            color: "#334155",
                            background: "#fff",
                            padding: "10px",
                            borderRadius: "6px",
                            border: "1px solid #e2e8f0",
                          }}
                        >
                          {item.comments}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        ) : (
          <p className="leadfollowup_comment_nodatafound">No comments found</p>
        )}
      </div>{" "}
      <Divider className="customer_statusupdate_divider" />
      <div
        className="customer_statusupdate_adddetailsContainer"
        style={{ position: "relative" }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: "10px",
          }}
        >
          <p
            className="customer_statusupdate_adddetails_heading"
            style={{ marginBottom: 0 }}
          >
            Update Follow-Up
          </p>
          <span style={{ fontSize: "10.5px", color: "#94a3b8" }}>
            1-tap select
          </span>
        </div>

        {/* 1. Communication */}
        <div style={{ marginBottom: "12px" }}>
          <div style={{ marginBottom: "5px" }}>
            <span
              style={{ fontSize: "11px", fontWeight: 600, color: "#1e293b" }}
            >
              Communication <span style={{ color: "#ef4444" }}>*</span>
            </span>
          </div>
          <div style={{ display: "flex", gap: "8px" }}>
            {communicationStatusOptions.map((opt) => {
              const active = String(communicationStatus) === String(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`adm_filter_pill ${active ? "active" : ""}`}
                  style={{
                    flex: 1,
                    justifyContent: "center",
                    padding: "5px 10px",
                    "--pill-color": "#4f46e5",
                  }}
                  onClick={() => {
                    const value = opt.id;
                    setCommunicationStatus(value);
                    setContactMode(null);
                    setResponseStatus(null);
                    setResponseStatusError("");
                    setFollowupType(null);
                    setNxtFollowupDate(null);
                    setNextFollowupTime(null);
                    setAddTodayFollowup(false);
                    if (validationTrigger) {
                      setCommunicationStatusError(selectValidator(value));
                      setContactModeError(selectValidator(null));
                      setFollowupTypeError(selectValidator(null));
                    } else {
                      setCommunicationStatusError("");
                    }
                  }}
                >
                  {opt.name}
                </button>
              );
            })}
          </div>
          {communicationStatusError && (
            <div
              style={{ fontSize: "10px", color: "#d32f2f", marginTop: "3px" }}
            >
              Communication {communicationStatusError}
            </div>
          )}
        </div>

        {/* 2. Mode / Reason & Response Status */}
        <Row gutter={[12, 8]} style={{ marginBottom: "12px" }}>
          <Col xs={24} sm={14}>
            <div style={{ marginBottom: "5px" }}>
              <span
                style={{ fontSize: "11px", fontWeight: 600, color: "#1e293b" }}
              >
                {communicationStatus == 2 ? "Reason" : "Mode"}{" "}
                <span style={{ color: "#ef4444" }}>*</span>
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {(communicationStatus == 2
                ? [
                    { id: 5, name: "Ringing" },
                    { id: 8, name: "Switched Off" },
                    { id: 9, name: "Busy" },
                    { id: 10, name: "Call Back" },
                    { id: 6, name: "Data Incorrect" },
                  ]
                : [
                    { id: 1, name: "Phone Call" },
                    { id: 2, name: "WhatsApp" },
                    { id: 4, name: "Email" },
                    { id: 7, name: "Direct" },
                  ]
              ).map((opt) => {
                const active = String(contactMode) === String(opt.id);
                const isDisabled = !communicationStatus;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isDisabled}
                    className={`adm_filter_pill ${active ? "active" : ""}`}
                    style={{
                      "--pill-color": "#4f46e5",
                      ...(isDisabled
                        ? { opacity: 0.55, cursor: "not-allowed" }
                        : {}),
                    }}
                    onClick={() => {
                      const value = opt.id;
                      setContactMode(value);
                      if ([5, 8, 9, 10].includes(Number(value))) {
                        setResponseStatus("Not-Received");
                        setResponseStatusError("");
                        setFollowupType(10);
                        setFollowupTypeError("");
                        if (showCounselOption) {
                          setCounsel("Not Given");
                          setCounselType(null);
                          setCounselTypeError("");
                        }
                      } else if (value == 6) {
                        setResponseStatus("Not-Received");
                        setResponseStatusError("");
                        setFollowupType(null);
                        setFollowupTypeError("");
                        setNxtFollowupDate(null);
                        setNxtFollowupDateError("");
                        setNextFollowupTime(null);
                        if (showCounselOption) {
                          setCounsel("Not Given");
                          setCounselType(null);
                          setCounselTypeError("");
                        }
                      } else {
                        setResponseStatus(null);
                        setResponseStatusError("");
                        setFollowupType(null);
                        setFollowupTypeError("");
                      }
                      if (validationTrigger) {
                        setContactModeError(selectValidator(value));
                      } else {
                        setContactModeError("");
                      }
                    }}
                  >
                    {opt.name}
                  </button>
                );
              })}
            </div>
            {contactModeError && (
              <div
                style={{ fontSize: "10px", color: "#d32f2f", marginTop: "3px" }}
              >
                {communicationStatus == 2 ? "Reason" : "Mode"}{" "}
                {contactModeError}
              </div>
            )}
          </Col>

          <Col xs={24} sm={10}>
            <div style={{ marginBottom: "5px" }}>
              <span
                style={{ fontSize: "11px", fontWeight: 600, color: "#1e293b" }}
              >
                Response Status <span style={{ color: "#ef4444" }}>*</span>
              </span>
            </div>
            <div style={{ display: "flex", gap: "6px" }}>
              {[
                { id: "Received", name: "Received" },
                { id: "Not-Received", name: "Not-Received" },
              ].map((opt) => {
                const active = responseStatus === opt.id;
                const isDisabled =
                  [5, 8, 9, 10].includes(Number(contactMode)) ||
                  contactMode == 6;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isDisabled}
                    className={`adm_filter_pill ${active ? "active" : ""}`}
                    style={{
                      flex: 1,
                      justifyContent: "center",
                      "--pill-color": "#4f46e5",
                      ...(isDisabled
                        ? { opacity: 0.55, cursor: "not-allowed" }
                        : {}),
                    }}
                    onClick={() => {
                      setResponseStatus(opt.id);
                      setResponseStatusError(selectValidator(opt.id));
                      if (opt.id === "Not-Received" && showCounselOption) {
                        setCounsel("Not Given");
                        setCounselType(null);
                        setCounselTypeError("");
                      }
                    }}
                  >
                    {opt.name}
                  </button>
                );
              })}
            </div>
            {responseStatusError && (
              <div
                style={{ fontSize: "10px", color: "#d32f2f", marginTop: "3px" }}
              >
                Response Status {responseStatusError}
              </div>
            )}
          </Col>
        </Row>

        {/* 3. Counsel (shown until Counsel is Given) */}
        {showCounselOption && (
          <div style={{ marginBottom: "12px" }}>
            <div style={{ marginBottom: "5px" }}>
              <span
                style={{ fontSize: "11px", fontWeight: 600, color: "#1e293b" }}
              >
                Counsel <span style={{ color: "#ef4444" }}>*</span>
              </span>
            </div>
            <div style={{ display: "flex", gap: "8px" }}>
              {[
                { id: "Given", name: "Given" },
                { id: "Not Given", name: "Not Given" },
                { id: "Demo Scheduled", name: "Demo Scheduled" },
              ].map((opt) => {
                const active = counsel === opt.id;
                const isDisabled =
                  [5, 8, 9, 10].includes(Number(contactMode)) ||
                  contactMode == 6 ||
                  responseStatus === "Not-Received" ||
                  !communicationStatus;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isDisabled}
                    className={`adm_filter_pill ${active ? "active" : ""}`}
                    style={{
                      flex: 1,
                      justifyContent: "center",
                      padding: "5px 10px",
                      "--pill-color": "#4f46e5",
                      ...(isDisabled
                        ? { opacity: 0.55, cursor: "not-allowed" }
                        : {}),
                    }}
                    onClick={() => {
                      const val = opt.id;
                      setCounsel(val);
                      if (val !== "Given") {
                        setCounselType(null);
                        setCounselTypeError("");
                      }
                    }}
                  >
                    {opt.name}
                  </button>
                );
              })}
            </div>

            {counsel === "Given" && (
              <div style={{ marginTop: "8px" }}>
                <div
                  style={{
                    fontSize: "10.5px",
                    fontWeight: 500,
                    color: "#475569",
                    marginBottom: "4px",
                  }}
                >
                  Counsel Type <span style={{ color: "#ef4444" }}>*</span>
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  {[
                    {
                      id: "Excellent",
                      label: "Excellent",
                      color: "#15803d",
                    },
                    {
                      id: "Good",
                      label: "Good",
                      color: "#1d4ed8",
                    },
                    {
                      id: "Poor",
                      label: "Poor",
                      color: "#b91c1c",
                    },
                  ].map((opt) => {
                    const active = counselType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`adm_filter_pill ${active ? "active" : ""}`}
                        style={{
                          flex: 1,
                          justifyContent: "center",
                          "--pill-color": opt.color,
                        }}
                        onClick={() => {
                          setCounselType(opt.id);
                          setCounselTypeError("");
                        }}
                      >
                        <span className="adm_filter_pill_dot" />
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
                      marginTop: "3px",
                    }}
                  >
                    Counsel Type {counselTypeError}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 4. Follow-up Type */}
        <div style={{ marginBottom: "12px" }}>
          <div style={{ marginBottom: "5px" }}>
            <span
              style={{ fontSize: "11px", fontWeight: 600, color: "#1e293b" }}
            >
              Follow-up Type <span style={{ color: "#ef4444" }}>*</span>
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {[
              { id: 5, name: "Sales Ready", color: "#dc2626" },
              { id: 1, name: "Highly Interested", color: "#f97316" },
              { id: 8, name: "Interested", color: "#eab308" },
              { id: 9, name: "Exploring", color: "#3b82f6" },
              { id: 10, name: "Not Responding", color: "#4b5563" },
              { id: 2, name: "Not Interested", color: "#111827" },
            ]
              .filter((option) =>
                is_moveto_interested
                  ? option.id !== 10 && option.id !== 2
                  : true,
              )
              .map((opt) => {
                const active = String(followupType) === String(opt.id);
                const isDisabled =
                  [5, 8, 9, 10].includes(Number(contactMode)) ||
                  contactMode == 6;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isDisabled}
                    className={`adm_filter_pill ${active ? "active" : ""}`}
                    style={{
                      "--pill-color": opt.color,
                      ...(isDisabled
                        ? { opacity: 0.55, cursor: "not-allowed" }
                        : {}),
                    }}
                    onClick={() => {
                      const value = opt.id;
                      setFollowupType(value);
                      setFollowupTypeError(selectValidator(value));
                      if (value == 2) {
                        setNxtFollowupDate(null);
                        setNxtFollowupDateError("");
                        setNextFollowupTime(null);
                        setInterestRate(1);
                      }
                    }}
                  >
                    <span className="adm_filter_pill_dot" />
                    <span>{opt.name}</span>
                  </button>
                );
              })}
          </div>
          {followupTypeError && (
            <div
              style={{ fontSize: "10px", color: "#d32f2f", marginTop: "3px" }}
            >
              Follow-up Type {followupTypeError}
            </div>
          )}
        </div>

        {/* 4. Next Follow-up Date & Time + Quick Presets */}
        <div style={{ marginBottom: "12px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "6px",
              marginBottom: "6px",
            }}
          >
            <span
              style={{ fontSize: "11px", fontWeight: 600, color: "#1e293b" }}
            >
              Next Follow-Up Date &amp; Time{" "}
              <span style={{ color: "#ef4444" }}>*</span>
            </span>
            <div style={{ display: "flex", gap: "4px" }}>
              {[
                {
                  label: "+2 Hours",
                  getDate: () => moment().add(2, "hours").toDate(),
                },
                {
                  label: "Tomorrow 10 AM",
                  getDate: () =>
                    moment()
                      .add(1, "day")
                      .hour(10)
                      .minute(0)
                      .second(0)
                      .toDate(),
                },
              ].map((preset) => {
                const isDisabled =
                  followupType == null ||
                  followupType === "" ||
                  followupType == 2 ||
                  contactMode == 6;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={isDisabled}
                    className="adm_filter_pill"
                    style={{
                      padding: "2px 8px",
                      fontSize: "10px",
                      marginBottom: 0,
                      ...(isDisabled
                        ? { opacity: 0.55, cursor: "not-allowed" }
                        : {}),
                    }}
                    onClick={() => {
                      const dt = preset.getDate();
                      setNxtFollowupDate(dt);
                      setNxtFollowupDateError("");
                      setNextFollowupTime(dt);
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
          <Row gutter={12}>
            <Col span={12}>
              <CommonNxtFollowupDatePicker
                label="Next Follow-up Date"
                height={"33px"}
                labelFontSize={"11px"}
                labelMarginTop={"0px"}
                fontSize={"11.5px"}
                iconSize={"15px"}
                required={true}
                value={nxtFollowupDate}
                onChange={(val) => {
                  setNxtFollowupDate(val);
                  setNxtFollowupDateError(selectValidator(val));
                }}
                leadTemperature={parseInt(leadDetails?.lead_status_id)}
                error={nxtFollowupDateError}
                disabled={
                  followupType == null ||
                  followupType === "" ||
                  followupType == 2
                }
                errorFontSize={"9px"}
              />
            </Col>
            <Col span={12}>
              <CommonMuiDateTimePicker
                label="Next Follow-up Time"
                required={false}
                value={nextFollowupTime}
                onChange={(val) => setNextFollowupTime(val)}
                error={""}
                onlyTime={true}
                height={"33px"}
                labelFontSize={"11px"}
                labelMarginTop={"0px"}
                fontSize={"11.5px"}
                iconSize={"15px"}
                disabled={
                  contactMode == 6 ||
                  followupType == null ||
                  followupType === "" ||
                  followupType == 2
                }
              />
            </Col>
          </Row>
        </div>

        {/* 5. Interest Rating & Add to today's follow-up */}
        <Row gutter={12} align="middle" style={{ marginBottom: "14px" }}>
          <Col span={12}>
            <p
              style={{
                fontWeight: "500",
                fontSize: "12px",
                color: "#475569",
                marginBottom: "2px",
              }}
            >
              Interest Rating
            </p>
            <Rate
              style={{ fontSize: "18px" }}
              value={interestRate}
              onChange={setInterestRate}
              disabled={contactMode == 6 || followupType == 2}
            />
          </Col>
          <Col
            span={12}
            style={{ display: "flex", justifyContent: "flex-end" }}
          >
            <Checkbox
              checked={addTodayFollowup}
              onChange={(e) => setAddTodayFollowup(e.target.checked)}
              disabled={contactMode == 6}
            >
              <span
                style={{
                  fontSize: "12px",
                  color: "#475569",
                  fontWeight: 500,
                }}
              >
                Add to today's follow-up list
              </span>
            </Checkbox>
          </Col>
        </Row>

        {/* <div style={{ marginBottom: "16px" }}>
          <Checkbox
            checked={addTodayFollowup}
            onChange={(e) => setAddTodayFollowup(e.target.checked)}
            disabled={contactMode == 6}
          >
            <span
              style={{
                fontSize: "13px",
                color: "#475569",
                fontWeight: 500,
              }}
            >
              Add to today's follow-up list
            </span>
          </Checkbox>
        </div> */}

        <div style={{ marginBottom: "12px" }}>
          <CommonTextArea
            label={"Remarks"}
            placeholder="Enter remarks..."
            value={newComment}
            onChange={(e) => {
              setNewComment(e.target.value);
              if (validationTrigger) {
                setNewCommentError(addressValidator(e.target.value));
              }
            }}
            error={newCommentError}
            disabled={contactMode == 6}
          />
        </div>
      </div>
      <div
        className="leadmanager_tablefiler_footer"
        style={{ display: "flex", justifyContent: "space-between" }}
      >
        <div className="leadfollowup_prev_next_container">
          {handlePrevious && handleNext && (
            <>
              <Button
                className="leadfollowup_prev_next_button"
                onClick={handlePrevious}
                disabled={currentIndex === 0}
              >
                Previous
              </Button>
              <Button
                className="leadfollowup_prev_next_button"
                onClick={handleNext}
                disabled={currentIndex === totalItems - 1}
              >
                Next
              </Button>
            </>
          )}
        </div>
        <div className="leadmanager_submitlead_buttoncontainer">
          {buttonLoading ? (
            <button className="users_adddrawer_loadingcreatebutton">
              <CommonSpinner />
            </button>
          ) : (
            <button
              className="users_adddrawer_createbutton"
              onClick={handleUpdateFollowUp}
            >
              Submit
            </button>
          )}
        </div>
      </div>
    </Drawer>
  );
}
