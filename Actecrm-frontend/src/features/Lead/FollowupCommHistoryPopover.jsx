import React, { useState } from "react";
import { Button, Popover, Spin } from "antd";
import moment from "moment";
import { FaWhatsapp } from "react-icons/fa";
import {
  FiAlertCircle,
  FiArrowDown,
  FiArrowUp,
  FiCalendar,
  FiCheckCircle,
  FiClock,
  FiMessageSquare,
  FiPhoneCall,
  FiPhoneMissed,
  FiUser,
} from "react-icons/fi";
import { MdOutlineSpeed } from "react-icons/md";
import { getLeadFollowupDetails } from "../ApiService/action";
import { getLeadTempVisual } from "./leadTypeVisuals";
import "../Followups/LeadFollowups.css";

export default function FollowupCommHistoryPopover({
  leadId,
  statusLabel,
  commRowClass,
  dotColor,
  isCommunicated,
  isNotCommunicated,
}) {
  const [histories, setHistories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [showAll, setShowAll] = useState(false);

  const handleOpenChange = async (open) => {
    if (!open || !leadId) return;
    setShowAll(false);
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await getLeadFollowupDetails({ lead_id: leadId });
      const list = res?.data?.data?.histories || [];
      setHistories(list);
    } catch (err) {
      console.error("Failed to fetch follow-up history:", err);
      setHistories([]);
      setErrorMsg(
        err?.response?.data?.details ||
          err?.response?.data?.message ||
          "Failed to load follow-up history.",
      );
    } finally {
      setLoading(false);
    }
  };

  const visibleHistories = showAll ? histories : histories.slice(0, 3);

  return (
    <Popover
      trigger={["hover", "click"]}
      placement="right"
      overlayClassName="fu_details_popover"
      onOpenChange={handleOpenChange}
      title={
        <div className="fu_popover_title">
          Follow-Up History{" "}
          {histories.length > 0 ? `(${histories.length})` : ""}
        </div>
      }
      content={
        loading ? (
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              minWidth: "300px",
              padding: "22px 0",
            }}
          >
            <Spin size="small" />
          </div>
        ) : errorMsg ? (
          <div
            style={{
              minWidth: "260px",
              padding: "12px 6px",
              textAlign: "center",
              fontSize: "12px",
              color: "#dc2626",
            }}
          >
            {errorMsg}
          </div>
        ) : histories.length === 0 ? (
          <div
            style={{
              minWidth: "240px",
              padding: "12px 4px",
              textAlign: "center",
              fontSize: "12px",
              color: "#64748b",
            }}
          >
            No follow-up history found.
          </div>
        ) : (
          <div>
            <div className="fu_popover_history_list">
              {visibleHistories.map((hItem, hIdx) => {
                const prevItem = histories[hIdx + 1];
                const hasScore =
                  hItem.lead_score !== null && hItem.lead_score !== undefined;
                const currScore = hasScore ? Number(hItem.lead_score) : null;
                const prevScore =
                  prevItem?.lead_score !== null &&
                  prevItem?.lead_score !== undefined
                    ? Number(prevItem.lead_score)
                    : null;
                const scoreDiff =
                  currScore !== null && prevScore !== null
                    ? currScore - prevScore
                    : 0;
                const isItemComm = Number(hItem.communication_status) === 1;
                const tempVisual = hItem.lead_status_name
                  ? getLeadTempVisual(
                      hItem.lead_status_id || hItem.lead_status_name,
                    )
                  : null;
                const modeLower = (hItem.contact_mode_name || "").toLowerCase();
                const isWhatsappMode = modeLower.includes("whatsapp");
                const isResponseReceived =
                  (hItem.response_status || "").toLowerCase() === "received";

                return (
                  <div
                    key={hItem.id || hIdx}
                    className={`fu_popover_history_item ${
                      isItemComm
                        ? "fu_popover_history_item--comm"
                        : "fu_popover_history_item--not-comm"
                    }`}
                  >
                    <div className="fu_popover_history_top">
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "10.5px",
                          fontWeight: 600,
                          lineHeight: 1,
                          padding: "3px 8px",
                          borderRadius: "999px",
                          background: isItemComm ? "#ecfdf5" : "#fff7ed",
                          color: isItemComm ? "#047857" : "#c2410c",
                          border: isItemComm
                            ? "1px solid #a7f3d0"
                            : "1px solid #fed7aa",
                        }}
                      >
                        {isItemComm ? (
                          <FiPhoneCall size={10} color="#059669" />
                        ) : (
                          <FiPhoneMissed size={10} color="#ea580c" />
                        )}
                        <span>{hItem.communication_status_name || "-"}</span>
                      </span>

                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                        }}
                      >
                        {hItem.lead_status_name && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "4px",
                              fontSize: "10px",
                              fontWeight: 600,
                              lineHeight: 1,
                              color: tempVisual?.color || "#334155",
                              background: tempVisual?.color
                                ? `${tempVisual.color}16`
                                : "#f1f5f9",
                              border: tempVisual?.color
                                ? `1px solid ${tempVisual.color}38`
                                : "1px solid #e2e8f0",
                              padding: "3px 7px",
                              borderRadius: "999px",
                            }}
                          >
                            {tempVisual?.icon}
                            <span>{hItem.lead_status_name}</span>
                          </span>
                        )}
                        {hasScore && (
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "3px",
                              fontSize: "10px",
                              fontWeight: 700,
                              lineHeight: 1,
                              padding: "3px 7px",
                              borderRadius: "999px",
                              background:
                                scoreDiff > 0
                                  ? "#ecfdf5"
                                  : scoreDiff < 0
                                    ? "#fef2f2"
                                    : "#f1f5f9",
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
                            <MdOutlineSpeed size={11} />
                            {scoreDiff > 0 && <FiArrowUp size={10} />}
                            {scoreDiff < 0 && <FiArrowDown size={10} />}
                            <span>LS {currScore}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {hItem.comments && (
                      <div className="fu_popover_history_comment_wrap">
                        <FiMessageSquare
                          size={12}
                          color="#6366f1"
                          style={{ flexShrink: 0, marginTop: "2px" }}
                        />
                        <div className="fu_popover_history_comment">
                          {hItem.comments}
                        </div>
                      </div>
                    )}

                    {(hItem.contact_mode_name ||
                      hItem.next_follow_up_date ||
                      hItem.response_status) && (
                      <div className="fu_popover_history_chips">
                        {hItem.contact_mode_name && (
                          <span
                            className="fu_popover_history_chip"
                            style={
                              !isItemComm
                                ? {
                                    background: "#fff7ed",
                                    border: "1px solid #fed7aa",
                                    color: "#c2410c",
                                  }
                                : isWhatsappMode
                                  ? {
                                      background: "#f0fdf4",
                                      border: "1px solid #bbf7d0",
                                      color: "#15803d",
                                    }
                                  : {
                                      background: "#eff6ff",
                                      border: "1px solid #bfdbfe",
                                      color: "#1d4ed8",
                                    }
                            }
                          >
                            {!isItemComm ? (
                              <FiPhoneMissed size={10} color="#ea580c" />
                            ) : isWhatsappMode ? (
                              <FaWhatsapp size={11} color="#16a34a" />
                            ) : (
                              <FiPhoneCall size={10} color="#2563eb" />
                            )}
                            <span>
                              {!isItemComm ? "Reason" : "Mode"}:{" "}
                              <b>{hItem.contact_mode_name}</b>
                            </span>
                          </span>
                        )}
                        {hItem.next_follow_up_date && (
                          <span
                            className="fu_popover_history_chip"
                            style={{
                              background: "#eef2ff",
                              border: "1px solid #c7d2fe",
                              color: "#3730a3",
                            }}
                          >
                            <FiCalendar size={10} color="#4f46e5" />
                            <span>
                              Next:{" "}
                              <b>
                                {moment(hItem.next_follow_up_date).format(
                                  "DD MMM YYYY",
                                )}
                              </b>
                            </span>
                          </span>
                        )}
                        {hItem.response_status && (
                          <span
                            className="fu_popover_history_chip"
                            style={
                              isResponseReceived
                                ? {
                                    background: "#ecfdf5",
                                    border: "1px solid #a7f3d0",
                                    color: "#047857",
                                  }
                                : {
                                    background: "#fef2f2",
                                    border: "1px solid #fecaca",
                                    color: "#dc2626",
                                  }
                            }
                          >
                            {isResponseReceived ? (
                              <FiCheckCircle size={10} color="#059669" />
                            ) : (
                              <FiAlertCircle size={10} color="#dc2626" />
                            )}
                            <span>{hItem.response_status}</span>
                          </span>
                        )}
                      </div>
                    )}

                    <div className="fu_popover_history_meta">
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontWeight: 500,
                          color: "#475569",
                        }}
                      >
                        <FiUser size={10} color="#6366f1" />
                        <span>
                          {hItem.updated_by && hItem.updated_by_name
                            ? `${hItem.updated_by} - ${hItem.updated_by_name}`
                            : hItem.updated_by_name || hItem.updated_by || "-"}
                        </span>
                      </span>
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                        }}
                      >
                        <FiClock size={10} color="#64748b" />
                        <span>
                          {hItem.updated_date
                            ? moment(hItem.updated_date).format(
                                "DD MMM YYYY, hh:mm A",
                              )
                            : "-"}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {histories.length > 3 && (
              <div className="fu_popover_showmore_wrap">
                <Button
                  type="link"
                  size="small"
                  style={{ fontSize: "11.5px", fontWeight: 600 }}
                  onClick={() => setShowAll((prev) => !prev)}
                >
                  {showAll
                    ? "Show Less"
                    : `Show More (${histories.length - 3})`}
                </Button>
              </div>
            )}
          </div>
        )
      }
    >
      <div
        role="button"
        tabIndex={0}
        className={`fu_combined_comm_row ${commRowClass}`}
      >
        {isCommunicated ? (
          <FiPhoneCall size={11} color="#059669" />
        ) : isNotCommunicated ? (
          <FiPhoneMissed size={11} color="#ea580c" />
        ) : (
          <span
            className="fu_comm_badge_dot"
            style={{ backgroundColor: dotColor }}
          />
        )}
        <span>{statusLabel}</span>
      </div>
    </Popover>
  );
}
