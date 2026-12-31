import React, { useEffect, useMemo, useState } from "react";
import "../Admissions/styles.css";
import { Drawer, Row, Col, Divider, Checkbox, Button } from "antd";
import moment from "moment";
import { FaRegCircleUser } from "react-icons/fa6";
import { FaWhatsapp } from "react-icons/fa";
import {
  MdOutlineEmail,
  MdOutlineDateRange,
  MdEventNote,
} from "react-icons/md";
import { IoCallOutline, IoLocationOutline } from "react-icons/io5";
import {
  FiArrowDown,
  FiArrowUp,
  FiAward,
  FiBookOpen,
  FiLayers,
  FiPhoneCall,
  FiPhoneForwarded,
  FiPhoneIncoming,
  FiPhoneMissed,
  FiPower,
  FiThumbsDown,
  FiThumbsUp,
  FiUserCheck,
} from "react-icons/fi";
import { BiRupee } from "react-icons/bi";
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
import {
  LEAD_TEMP_OPTIONS,
  SuggestedRemarksBar,
  calculateLeadScore,
  getLeadScoreBand,
  getLeadTempVisual,
} from "./leadTypeVisuals";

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
  const [leadTemperature, setLeadTemperature] = useState(null);
  const [leadTemperatureError, setLeadTemperatureError] = useState("");
  const [nxtFollowupDate, setNxtFollowupDate] = useState(null);
  const [nxtFollowupDateError, setNxtFollowupDateError] = useState("");
  const [nextFollowupTime, setNextFollowupTime] = useState(null);
  const [interestRate, setInterestRate] = useState(1);
  const [addTodayFollowup, setAddTodayFollowup] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [newCommentError, setNewCommentError] = useState("");
  const [remarksFocused, setRemarksFocused] = useState(false);
  const [validationTrigger, setValidationTrigger] = useState(false);
  const [buttonLoading, setButtonLoading] = useState(false);

  const communicationStatusOptions = [
    { id: 1, name: "Communicated" },
    { id: 2, name: "Not Communicated" },
  ];

  const showCounselOption = leadDetails?.counsel !== "Given";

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

  const displayedScore = communicationStatus
    ? leadScoreResult.totalScore
    : Number(leadDetails?.lead_score ?? 0);
  const displayedScoreBand = communicationStatus
    ? leadScoreResult.band
    : getLeadScoreBand(displayedScore);

  useEffect(() => {
    if (isOpen) {
      setCounsel(leadDetails?.counsel || "Not Given");
      setCounselType(leadDetails?.counsel_type || null);
      setCounselTypeError("");
      setLeadTemperature(null);
      setLeadTemperatureError("");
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
    setLeadTemperature(leadDetails?.lead_status_id || null);
    setLeadTemperatureError("");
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
    const responseStatusValidate = "";
    const followupTypeValidate = "";
    const counselTypeValidate =
      communicationStatus == 1 &&
      showCounselOption &&
      (counsel === "Given" || counsel === "Demo Scheduled")
        ? selectValidator(counselType)
        : "";
    const leadTemperatureValidate =
      communicationStatus == 1 ? selectValidator(leadTemperature) : "";
    const nxtFollowdateValidate =
      !communicationStatus ||
      contactMode == 6 ||
      (communicationStatus == 1 && leadTemperature == 6)
        ? ""
        : selectValidator(nxtFollowupDate);
    const commentValidate = addressValidator(newComment);

    setCommunicationStatusError(communicationStatusValidate);
    setContactModeError(contactModeValidate);
    setResponseStatusError(responseStatusValidate);
    setFollowupTypeError(followupTypeValidate);
    setCounselTypeError(counselTypeValidate);
    setLeadTemperatureError(leadTemperatureValidate);
    setNxtFollowupDateError(nxtFollowdateValidate);
    setNewCommentError(commentValidate);

    if (
      communicationStatusValidate ||
      contactModeValidate ||
      responseStatusValidate ||
      followupTypeValidate ||
      counselTypeValidate ||
      leadTemperatureValidate ||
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
        lead_action_id: null,
        lead_temperature_id: communicationStatus == 1 ? leadTemperature : null,
        lead_score: leadScoreResult.totalScore,
        comments: newComment,
        communication_status: communicationStatus,
        contact_mode: contactMode,
        response_status: null,
        ...(communicationStatus == 1 && showCounselOption
          ? {
              counsel,
              counsel_type:
                counsel === "Given" || counsel === "Demo Scheduled"
                  ? counselType
                  : null,
            }
          : {}),
        interest_rate: interestRate,
        updated_by:
          converAsJson && converAsJson.user_id ? converAsJson.user_id : 0,
        updated_date: formatToBackendIST(new Date()),
      };

      console.log("move to interested payload", moveto_interested_payload);
      try {
        await moveToInterested(moveto_interested_payload);
        CommonMessage("success", "Lead has been moved successfully");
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
        lead_status_id: null,
        lead_temperature_id: communicationStatus == 1 ? leadTemperature : null,
        lead_score: leadScoreResult.totalScore,
        lead_id: leadId,
        communication_status: communicationStatus,
        contact_mode: contactMode,
        response_status: null,
        ...(communicationStatus == 1 && showCounselOption
          ? {
              counsel,
              counsel_type:
                counsel === "Given" || counsel === "Demo Scheduled"
                  ? counselType
                  : null,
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
      {(() => {
        const tempVisual = LEAD_TEMP_OPTIONS.find(
          (t) =>
            String(t.id) === String(leadDetails?.lead_status_id) ||
            t.name
              .toLowerCase()
              .startsWith(String(leadDetails?.lead_status || "").toLowerCase()),
        );
        const formattedFees = leadDetails?.primary_fees
          ? `₹${Number(leadDetails.primary_fees).toLocaleString("en-IN")}`
          : "-";
        const executiveText = leadDetails?.lead_assigned_to_id
          ? `${leadDetails.lead_assigned_to_id}${
              leadDetails.lead_assigned_to_name
                ? ` - ${leadDetails.lead_assigned_to_name}`
                : ""
            }`
          : "-";
        const counselText =
          (leadDetails?.counsel === "Given" ||
            leadDetails?.counsel === "Demo Scheduled") &&
          leadDetails?.counsel_type
            ? `${leadDetails.counsel} (${leadDetails.counsel_type})`
            : leadDetails?.counsel || "-";

        const formatPhoneWithCode = (code, number) => {
          if (!number) return "-";
          const cleanCode = code ? String(code).trim() : "";
          const formattedCode = cleanCode
            ? cleanCode.startsWith("+")
              ? cleanCode
              : `+${cleanCode}`
            : "";
          return formattedCode ? `${formattedCode} ${number}` : String(number);
        };

        const summaryItems = [
          {
            key: "mobile",
            icon: <IoCallOutline size={13} />,
            label: "Mobile",
            value: formatPhoneWithCode(
              leadDetails?.phone_code,
              leadDetails?.phone,
            ),
          },
          {
            key: "whatsapp",
            icon: <FaWhatsapp size={13} color="#16a34a" />,
            label: "WhatsApp",
            value: formatPhoneWithCode(
              leadDetails?.whatsapp_phone_code || leadDetails?.phone_code,
              leadDetails?.whatsapp,
            ),
          },
          {
            key: "course",
            icon: <FiBookOpen size={13} />,
            label: "Course",
            value: leadDetails?.primary_course || "-",
          },
          {
            key: "fees",
            icon: <BiRupee size={14} color="#047857" />,
            label: "Course Fees",
            value: formattedFees,
            isPrice: true,
          },
          {
            key: "branch",
            icon: <IoLocationOutline size={13} />,
            label: "Branch / Area",
            value:
              leadDetails?.branch_name ||
              leadDetails?.district ||
              leadDetails?.area_id ||
              "-",
          },
          {
            key: "batch",
            icon: <FiLayers size={13} />,
            label: "Batch Track",
            value: leadDetails?.batch_track || "-",
          },
          {
            key: "next_followup",
            icon: <MdOutlineDateRange size={13} />,
            label: "Next Follow-Up",
            value: leadDetails?.next_follow_up_date
              ? moment(leadDetails.next_follow_up_date).format("DD MMM YYYY")
              : "-",
          },
          {
            key: "joining",
            icon: <MdEventNote size={13} />,
            label: "Expected Joining",
            value: leadDetails?.expected_join_date
              ? moment(leadDetails.expected_join_date).format("DD MMM YYYY")
              : "-",
          },
          {
            key: "counsel",
            icon: <FiUserCheck size={13} />,
            label: "Counselling",
            value: counselText,
          },
          {
            key: "executive",
            icon: <FaRegCircleUser size={13} />,
            label: "Lead Executive",
            value: executiveText,
          },
        ];

        return (
          <div className="fu_lead_summary_card" style={{ marginTop: "20px" }}>
            <div className="fu_lead_summary_header">
              <div className="fu_lead_summary_identity">
                <CommonAvatar
                  itemName={leadDetails?.name || "Lead"}
                  avatarSize={34}
                />
                <div style={{ minWidth: 0 }}>
                  <div className="fu_lead_summary_name">
                    {leadDetails?.name || "-"}
                  </div>
                  <div className="fu_lead_summary_sub">
                    <span>{leadDetails?.email || "-"}</span>
                  </div>
                </div>
              </div>
              <div className="fu_lead_summary_badges">
                {leadDetails?.lead_status && (
                  <span
                    className="fu_lead_summary_pill"
                    style={{
                      background: `${tempVisual?.color || "#4f46e5"}18`,
                      color: tempVisual?.color || "#4f46e5",
                      border: `1px solid ${tempVisual?.color || "#4f46e5"}40`,
                    }}
                  >
                    {tempVisual?.icon}
                    <span>{leadDetails.lead_status}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="fu_lead_summary_grid">
              {summaryItems.map((item) => (
                <div key={item.key} className="fu_lead_summary_item">
                  <span className="fu_lead_summary_item_label">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  <span
                    className={`fu_lead_summary_item_value ${
                      item.isPrice ? "fu_lead_summary_item_value--price" : ""
                    }`}
                    title={String(item.value)}
                  >
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      })()}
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
                    new Date(a.updated_date || a.created_date) ||
                  (b.id || 0) - (a.id || 0),
              )
              .map((item, index, sortedArr) => {
                const prevItem = sortedArr[index + 1];
                const hasScore =
                  item.lead_score !== null && item.lead_score !== undefined;
                const currentScore = hasScore ? Number(item.lead_score) : null;
                const prevScore =
                  prevItem?.lead_score !== null &&
                  prevItem?.lead_score !== undefined
                    ? Number(prevItem.lead_score)
                    : null;
                const scoreDiff =
                  currentScore !== null && prevScore !== null
                    ? currentScore - prevScore
                    : 0;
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
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            flexWrap: "wrap",
                            justifyContent: "flex-end",
                          }}
                        >
                          {hasScore && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "3px",
                                padding: "3px 9px",
                                borderRadius: "20px",
                                fontSize: "11px",
                                fontWeight: 700,
                                background:
                                  scoreDiff > 0
                                    ? "#ecfdf5"
                                    : scoreDiff < 0
                                      ? "#fef2f2"
                                      : "#f8fafc",
                                color:
                                  scoreDiff > 0
                                    ? "#15803d"
                                    : scoreDiff < 0
                                      ? "#dc2626"
                                      : "#475569",
                                border:
                                  scoreDiff > 0
                                    ? "1px solid #bbf7d0"
                                    : scoreDiff < 0
                                      ? "1px solid #fecaca"
                                      : "1px solid #e2e8f0",
                              }}
                            >
                              {scoreDiff > 0 && <FiArrowUp size={12} />}
                              {scoreDiff < 0 && <FiArrowDown size={12} />}
                              <span>LS {currentScore}</span>
                            </span>
                          )}
                          {item.lead_status_name &&
                            (() => {
                              const tempVisual = getLeadTempVisual(
                                item.lead_status_id || item.lead_status_name,
                              );
                              const badgeColor = tempVisual?.color || baseColor;
                              return (
                                <div
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    background:
                                      item.lead_status_name === "Not Interested"
                                        ? "#fef2f2"
                                        : `${badgeColor}18`,
                                    color: badgeColor,
                                    border:
                                      item.lead_status_name === "Not Interested"
                                        ? "1px solid #fecaca"
                                        : `1px solid ${badgeColor}45`,
                                    padding: "4px 10px",
                                    borderRadius: "20px",
                                    fontSize: "11px",
                                    fontWeight: 600,
                                  }}
                                >
                                  {tempVisual?.icon}
                                  <span>
                                    {item.lead_status_name === "Dormant" ||
                                    item.lead_status_id == 4
                                      ? "Junk"
                                      : item.lead_status_name}
                                  </span>
                                </div>
                              );
                            })()}
                        </div>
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
                            {Number(item.communication_status) === 2 ||
                            item.communication_status_name ===
                              "Not Communicated" ||
                            item.communication_status_name ===
                              "Not-Communicated"
                              ? "Reason:"
                              : "Mode:"}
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
                color: displayedScoreBand.color,
                fontWeight: 700,
              }}
            >
              {displayedScore} / 100
            </span>
          </div>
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
                    "--pill-color":
                      Number(opt.id) === 2 ? "#ea580c" : "#059669",
                  }}
                  onClick={() => {
                    const value = opt.id;
                    setCommunicationStatus(value);
                    setContactMode(null);
                    setResponseStatus(null);
                    setResponseStatusError("");
                    setFollowupType(null);
                    setFollowupTypeError("");
                    setNxtFollowupDate(null);
                    setNxtFollowupDateError("");
                    setNextFollowupTime(null);
                    setAddTodayFollowup(false);
                    if (newComment === "Junk") {
                      setNewComment("");
                      setNewCommentError("");
                    }
                    if (value == 2 && showCounselOption) {
                      setCounsel("Not Given");
                      setCounselType(null);
                      setCounselTypeError("");
                    }
                    if (value == 2) {
                      setLeadTemperature(leadDetails?.lead_status_id || null);
                    } else {
                      setLeadTemperature(null);
                    }
                    setLeadTemperatureError("");
                    if (validationTrigger) {
                      setCommunicationStatusError(selectValidator(value));
                      setContactModeError(selectValidator(null));
                      setLeadTemperatureError(
                        value == 1 ? selectValidator(null) : "",
                      );
                    } else {
                      setCommunicationStatusError("");
                    }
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
              style={{ fontSize: "10px", color: "#d32f2f", marginTop: "3px" }}
            >
              Communication {communicationStatusError}
            </div>
          )}
        </div>

        {/* 2. Mode / Reason */}
        <div style={{ marginBottom: "12px" }}>
          <div style={{ marginBottom: "5px" }}>
            <span
              style={{ fontSize: "11px", fontWeight: 600, color: "#1e293b" }}
            >
              {communicationStatus == 2
                ? "Non-Communication Reason"
                : "Communication Mode"}{" "}
              <span style={{ color: "#ef4444" }}>*</span>
            </span>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
            {(communicationStatus == 2
              ? [
                  {
                    id: 5,
                    name: "Ringing",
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
              const isDisabled = !communicationStatus;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isDisabled}
                  className={`adm_filter_pill ${active ? "active" : ""}`}
                  style={{
                    "--pill-color": opt.color || "#4f46e5",
                    ...(isDisabled
                      ? { opacity: 0.55, cursor: "not-allowed" }
                      : {}),
                  }}
                  onClick={() => {
                    const value = opt.id;
                    setContactMode(value);
                    if ([5, 8, 9, 10].includes(Number(value))) {
                      setResponseStatus(null);
                      setResponseStatusError("");
                      setFollowupType(null);
                      setFollowupTypeError("");
                      if (newComment === "Junk") {
                        setNewComment("");
                        setNewCommentError("");
                      }
                      if (showCounselOption) {
                        setCounsel("Not Given");
                        setCounselType(null);
                        setCounselTypeError("");
                      }
                    } else if (value == 6) {
                      setResponseStatus(null);
                      setResponseStatusError("");
                      setFollowupType(null);
                      setFollowupTypeError("");
                      setNxtFollowupDate(null);
                      setNxtFollowupDateError("");
                      setNextFollowupTime(null);
                      setNewComment("Junk");
                      setNewCommentError("");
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
                      if (newComment === "Junk") {
                        setNewComment("");
                        setNewCommentError("");
                      }
                    }
                    if (validationTrigger) {
                      setContactModeError(selectValidator(value));
                    } else {
                      setContactModeError("");
                    }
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
              style={{ fontSize: "10px", color: "#d32f2f", marginTop: "3px" }}
            >
              {communicationStatus == 2 ? "Reason" : "Mode"} {contactModeError}
            </div>
          )}
        </div>

        {/* 3. Counsel (shown when Communicated and Counsel is not yet Given) */}
        {communicationStatus != 2 && showCounselOption && (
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
                      if (val === "Not Given") {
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

            {(counsel === "Given" || counsel === "Demo Scheduled") && (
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
                      icon: <FiAward size={13} />,
                    },
                    {
                      id: "Good",
                      label: "Good",
                      color: "#1d4ed8",
                      icon: <FiThumbsUp size={13} />,
                    },
                    {
                      id: "Poor",
                      label: "Poor",
                      color: "#b91c1c",
                      icon: <FiThumbsDown size={13} />,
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

        {/* 3B. Lead Temperature (editable when Communicated; read-only previous temp when Not Communicated) */}
        {(communicationStatus == 1 || communicationStatus == 2) && (
          <div style={{ marginBottom: "12px" }}>
            <div style={{ marginBottom: "5px" }}>
              <span
                style={{ fontSize: "11px", fontWeight: 600, color: "#1e293b" }}
              >
                Lead Temp.{" "}
                {communicationStatus == 1 && (
                  <span style={{ color: "#ef4444" }}>*</span>
                )}
              </span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {LEAD_TEMP_OPTIONS.filter((opt) => opt.id !== 4).map((opt) => {
                const active = String(leadTemperature) === String(opt.id);
                const isTempDisabled = communicationStatus == 2;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={isTempDisabled}
                    className={`adm_filter_pill ${active ? "active" : ""}`}
                    style={{
                      "--pill-color": opt.color || "#4f46e5",
                      ...(isTempDisabled
                        ? {
                            opacity: active ? 0.85 : 0.55,
                            cursor: "not-allowed",
                          }
                        : {}),
                    }}
                    onClick={() => {
                      if (isTempDisabled) return;
                      const val = opt.id;
                      setLeadTemperature(val);
                      setLeadTemperatureError("");
                      if (val == 6) {
                        setNxtFollowupDate(null);
                        setNxtFollowupDateError("");
                        setNextFollowupTime(null);
                        setAddTodayFollowup(false);
                      }
                    }}
                  >
                    {opt.icon ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          color: active ? "#ffffff" : opt.color || "#4f46e5",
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
                style={{ fontSize: "10px", color: "#d32f2f", marginTop: "3px" }}
              >
                Lead Temp. {leadTemperatureError}
              </div>
            )}
          </div>
        )}

        {/* 4. Follow-Up Planning */}
        <div
          style={{
            borderTop: "1px solid #e2e8f0",
            margin: "12px 0 10px",
            paddingTop: "10px",
          }}
        >
          <p
            className="customer_statusupdate_adddetails_heading"
            style={{ marginBottom: "8px", fontSize: "13px" }}
          >
            Follow-Up Planning
          </p>
        </div>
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
              {communicationStatus &&
              contactMode != 6 &&
              !(communicationStatus == 1 && leadTemperature == 6) ? (
                <span style={{ color: "#ef4444" }}>*</span>
              ) : null}
            </span>
            <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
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
                  (communicationStatus == 1 && leadTemperature == 6);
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
                required={Boolean(
                  communicationStatus &&
                  contactMode != 6 &&
                  !(communicationStatus == 1 && leadTemperature == 6),
                )}
                value={nxtFollowupDate}
                onChange={(val) => {
                  setNxtFollowupDate(val);
                  setNxtFollowupDateError(selectValidator(val));
                }}
                leadTemperature={parseInt(
                  leadTemperature || leadDetails?.lead_status_id,
                )}
                error={nxtFollowupDateError}
                disabled={
                  !communicationStatus ||
                  contactMode == 6 ||
                  (communicationStatus == 1 && leadTemperature == 6)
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
                  !communicationStatus ||
                  contactMode == 6 ||
                  (communicationStatus == 1 && leadTemperature == 6)
                }
              />
            </Col>
          </Row>
        </div>

        <div
          style={{ marginBottom: "12px", position: "relative" }}
          onFocusCapture={() => setRemarksFocused(true)}
          onBlurCapture={() => setRemarksFocused(false)}
        >
          <SuggestedRemarksBar
            value={newComment}
            visible={remarksFocused}
            onSelect={(text) => {
              setNewComment(text);
              if (validationTrigger) {
                setNewCommentError(addressValidator(text));
              }
            }}
            disabled={contactMode == 6}
          />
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
