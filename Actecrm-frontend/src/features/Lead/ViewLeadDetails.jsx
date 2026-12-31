import React, { useEffect, useState } from "react";
import { Row, Col, Typography, Spin, Empty, Tooltip } from "antd";
import { Country, State } from "country-state-city";
import moment from "moment";
import { FaRegUser, FaRegEye } from "react-icons/fa";
import {
  MdPerson,
  MdPhone,
  MdAssignment,
  MdBook,
  MdEventNote,
  MdSearch,
} from "react-icons/md";
import {
  FiArrowDown,
  FiArrowUp,
  FiBookOpen,
  FiCalendar,
  FiClock,
  FiGlobe,
  FiLayers,
  FiMail,
  FiMapPin,
  FiMonitor,
  FiUser,
  FiUserPlus,
} from "react-icons/fi";
import { HiOutlineBuildingOffice2 } from "react-icons/hi2";
import { BiRupee } from "react-icons/bi";
import { getLeadById } from "../ApiService/action";
import CommonAvatar from "../Common/CommonAvatar";
import EllipsisTooltip from "../Common/EllipsisTooltip";
import CustomerHistory from "../Customers/CustomerHistory";
import {
  BATCH_MODE_OPTIONS,
  BATCH_TYPE_OPTIONS,
  TRAINING_MODE_OPTIONS,
  getLeadTempVisual,
  getLeadTypeVisual,
  getOptionVisualByIdOrName,
} from "./leadTypeVisuals";

const { Text } = Typography;

export default function ViewLeadDetails({ leadData: initialData }) {
  const [leadData, setLeadData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const [isOpenCustomerHistoryDrawer, setIsOpenCustomerHistoryDrawer] =
    useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState(null);

  useEffect(() => {
    if (initialData?.id) {
      fetchLeadDetails();
    }
  }, [initialData]);

  const fetchLeadDetails = async () => {
    try {
      setLoading(true);
      const res = await getLeadById(initialData.id);
      console.log("particular lead details", res);
      if (res?.data?.data) {
        setLeadData(res.data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!leadData) return null;

  const renderField = (label, value, icon = null, iconColor = "#64748b") => (
    <div style={{ marginBottom: "8px" }}>
      <Text
        style={{
          fontFamily: "'Poppins', sans-serif",
          fontSize: "12px",
          display: "block",
          marginBottom: "2px",
          color: "#64748b",
          fontWeight: 500,
        }}
      >
        {label}
      </Text>
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        {icon && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              color: iconColor,
              flexShrink: 0,
            }}
          >
            {icon}
          </span>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <EllipsisTooltip isViewLeadDetailsText={true} text={value || "-"} />
        </div>
      </div>
    </div>
  );

  const cardStyle = {
    borderRadius: "8px",
    border: "1px solid #e2e8f0",
    boxShadow: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
    background: "#fff",
    padding: "12px",
  };

  const HeaderTitle = ({ icon, title }) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        marginBottom: "12px",
        borderBottom: "1px solid #f1f5f9",
        paddingBottom: "6px",
      }}
    >
      {icon}
      <span
        style={{
          fontFamily: "'Poppins', sans-serif",
          color: "#1e3a8a",
          fontSize: "14px",
          fontWeight: 600,
        }}
      >
        {title}
      </span>
    </div>
  );

  const getCommunicationStatusName = (id) => {
    switch (id) {
      case 1:
        return "Contactable";
      case 2:
        return "Not Contactable";
      default:
        return "-";
    }
  };

  const getContactModeName = (id) => {
    switch (id) {
      case 1:
        return "Phone Call";
      case 2:
        return "WhatsApp";
      case 3:
        return "SMS";
      case 4:
        return "Email";
      case 5:
        return "Data Correct But No Response";
      case 6:
        return "Data Incorrect";
      default:
        return "-";
    }
  };

  const getCountryName = (countryCode) => {
    let countryName = "";
    const countries = Country.getAllCountries();

    const findCountry = countries.find((f) => f.isoCode == countryCode);

    if (findCountry) {
      countryName = findCountry.name;
    } else {
      countryName = "";
    }
    return countryName;
  };

  const getStateName = (countryCode, stateCode) => {
    const stateList = State.getStatesOfCountry(countryCode);
    const updateSates = stateList.map((s) => {
      return { ...s, id: s.isoCode };
    });

    let stateName = "";

    const findState = updateSates.find((f) => f.id == stateCode);
    if (findState) {
      stateName = findState.name;
    } else {
      stateName = "";
    }
    return stateName;
  };

  const formatDateTime = (date, format = "DD MMM YYYY hh:mm A") => {
    return date ? moment(date).format(format) : "-";
  };

  return (
    <div
      style={{
        padding: "24px",
        background: "#fff",
        minHeight: "100%",
        fontFamily: "'Poppins', sans-serif",
        display: "flex",
        flexDirection: "column",
        gap: "16px",
      }}
    >
      {/* 5. Assignment */}
      <div style={cardStyle}>
        <HeaderTitle
          icon={<MdAssignment size={18} color="#2563eb" />}
          title="Assignment"
        />
        <Row gutter={24}>
          <Col span={6}>
            <div style={{ marginBottom: "8px" }}>
              <Text
                style={{
                  fontFamily: "'Poppins', sans-serif",
                  fontSize: "12px",
                  display: "block",
                  marginBottom: "2px",
                  color: "#64748b",
                  fontWeight: 500,
                }}
              >
                Is Re-Assigned
              </Text>
              <div style={{ marginTop: "4px" }}>
                {leadData?.re_assigned_date ? (
                  <div className="viewlead_iscustomer_badge_yes">
                    <div className="viewlead_iscustomer_dot"></div>
                    <span>Yes</span>
                  </div>
                ) : (
                  <div className="viewlead_iscustomer_badge_no">
                    <span>No</span>
                  </div>
                )}
              </div>
            </div>
          </Col>

          {leadData?.re_assigned_date && (
            <Col span={6}>
              {renderField(
                "Re-Assign Date",
                formatDateTime(leadData.re_assigned_date),
              )}
            </Col>
          )}
          <Col span={6}>
            {renderField("Assigned Branch", leadData.assigned_branch_name)}
          </Col>
          {leadData?.assigned_branch_manager_name && (
            <Col span={6}>
              {renderField(
                "Assigned Manager",
                `${leadData.assigned_branch_manager_view_user_id} - ${leadData.assigned_branch_manager_name}`,
              )}
            </Col>
          )}
          <Col span={6}>
            {renderField(
              "Region Manager",
              `${leadData.assigned_region_manager_view_user_id} - ${leadData.assigned_region_manager_name}`,
            )}
          </Col>
          <Col span={6}>
            {renderField(
              "Assigned Executive",
              `${leadData.lead_assigned_to_view_user_id} - ${leadData.lead_assigned_to_name}`,
            )}
          </Col>
          <Col span={6}>
            {renderField(
              "Lead Owner",
              `${leadData?.view_user_id} - ${leadData.user_name}`,
            )}
          </Col>
        </Row>
      </div>
      {/* 1. Basic Information */}
      <div style={cardStyle}>
        <HeaderTitle
          icon={<MdPerson size={18} color="#2563eb" />}
          title="Basic Information"
        />
        <Row gutter={24}>
          <Col span={6}>
            {renderField(
              "Lead Date & Time",
              formatDateTime(leadData.created_date),
            )}
          </Col>
          <Col span={6}>
            {renderField("Candidate Name", leadData.name, <FiUser size={14} />)}
          </Col>
          <Col span={6}>
            {renderField(
              "Mobile Number",
              leadData.phone
                ? `+${leadData.phone_code || "91"} ${leadData.phone}`
                : "-",
            )}
          </Col>
          <Col span={6}>
            {renderField(
              "WhatsApp Number",
              leadData.whatsapp
                ? `+${leadData.whatsapp_phone_code || "91"} ${leadData.whatsapp}`
                : "-",
            )}
          </Col>
          <Col span={6}>
            {renderField("Email", leadData.email, <FiMail size={14} />)}
          </Col>
          <Col span={6}>
            {renderField(
              "Country",
              getCountryName(leadData.country),
              <FiGlobe size={14} />,
            )}
          </Col>
          <Col span={6}>
            {renderField(
              "State",
              getStateName(leadData.country, leadData.state),
              <HiOutlineBuildingOffice2 size={15} />,
            )}
          </Col>
          <Col span={6}>
            {renderField(
              "Area",
              leadData.district || leadData.area_id,
              <FiMapPin size={14} />,
            )}
          </Col>
          <Col span={6}>
            <div style={{ marginBottom: "8px" }}>
              <Text
                style={{
                  fontFamily: "'Poppins', sans-serif",
                  fontSize: "12px",
                  display: "block",
                  marginBottom: "2px",
                  color: "#64748b",
                  fontWeight: 500,
                }}
              >
                Is Customer
              </Text>
              <div style={{ marginTop: "4px" }}>
                {leadData?.is_customer_reg === 1 ? (
                  <div className="viewlead_iscustomer_badge_yes">
                    <div className="viewlead_iscustomer_dot"></div>
                    <span>Yes</span>
                    <Tooltip
                      placement="bottom"
                      title="View Customer Track"
                      className="leadtable_comments_tooltip"
                    >
                      <div
                        className="viewlead_iscustomer_icon_btn"
                        onClick={() => {
                          setSelectedCustomerId(leadData?.customer_id || null);
                          setIsOpenCustomerHistoryDrawer(true);
                        }}
                      >
                        <FaRegEye size={12} />
                      </div>
                    </Tooltip>
                  </div>
                ) : (
                  <div className="viewlead_iscustomer_badge_no">
                    <span>No</span>
                  </div>
                )}
              </div>
            </div>
          </Col>
        </Row>
      </div>

      {/* 2. Lead Source */}
      <div style={cardStyle}>
        <HeaderTitle
          icon={<MdSearch size={18} color="#2563eb" />}
          title="Lead Source"
        />
        <Row gutter={24}>
          <Col span={6}>
            {(() => {
              const sourceVisual = leadData?.lead_type
                ? getLeadTypeVisual(leadData.lead_type)
                : null;
              return renderField(
                "Lead Source",
                leadData.lead_type,
                sourceVisual?.icon,
                sourceVisual?.color || "#64748b",
              );
            })()}
          </Col>
          {leadData?.referral_name && (
            <Col span={6}>
              {renderField(
                "Referral Name",
                leadData.referral_name,
                <FiUserPlus size={14} />,
              )}
            </Col>
          )}
        </Row>
      </div>

      {/* 3. Course Requirement */}
      <div style={cardStyle}>
        <HeaderTitle
          icon={<MdBook size={18} color="#2563eb" />}
          title="Course Requirement"
        />
        <Row gutter={[24, 12]}>
          <Col span={6}>
            {renderField(
              "Primary Course",
              leadData.primary_course,
              <FiBookOpen size={14} />,
            )}
          </Col>
          <Col span={6}>
            {renderField(
              "Fees",
              leadData.primary_fees ? `₹${leadData.primary_fees}` : "-",
              <BiRupee size={15} />,
            )}
          </Col>
          <Col span={6}>
            {(() => {
              const modeVisual = getOptionVisualByIdOrName(
                TRAINING_MODE_OPTIONS,
                leadData?.preferred_mode || leadData?.preferred_mode_name,
              );
              return renderField(
                "Training Mode",
                leadData?.preferred_mode_name || "-",
                modeVisual?.icon || <FiMonitor size={14} />,
                modeVisual?.color || "#64748b",
              );
            })()}
          </Col>
          {(leadData?.preferred_mode == 2 ||
            leadData?.preferred_branch_name) && (
            <Col span={6}>
              {renderField(
                "Branch",
                leadData?.preferred_branch_name || "-",
                <FiMapPin size={14} />,
              )}
            </Col>
          )}
          <Col span={6}>
            {(() => {
              const batchTypeVisual = getOptionVisualByIdOrName(
                BATCH_TYPE_OPTIONS,
                leadData?.batch_track_id || leadData?.batch_track,
              );
              return renderField(
                "Batch Type",
                leadData?.batch_track || "-",
                batchTypeVisual?.icon || <FiCalendar size={14} />,
                batchTypeVisual?.color || "#64748b",
              );
            })()}
          </Col>
          <Col span={6}>
            {(() => {
              const batchModeVisual = getOptionVisualByIdOrName(
                BATCH_MODE_OPTIONS,
                leadData?.preferred_batch || leadData?.preferred_batch_name,
              );
              return renderField(
                "Batch Mode",
                leadData?.preferred_batch_name || "-",
                batchModeVisual?.icon || <FiLayers size={14} />,
                batchModeVisual?.color || "#64748b",
              );
            })()}
          </Col>
        </Row>
      </div>

      {/* 4. Screening */}
      <div style={cardStyle}>
        <HeaderTitle
          icon={<MdPhone size={18} color="#2563eb" />}
          title="Screening"
        />
        <Row gutter={[24, 12]}>
          <Col span={6}>
            {renderField(
              "Communication Status",
              leadData?.communication_status_name || "-",
            )}
          </Col>
          <Col span={6}>
            {renderField(
              Number(leadData?.communication_status_id) === 2
                ? "Non-Communication Reason"
                : "Communication Mode",
              leadData?.contact_mode_name || "-",
            )}
          </Col>
          {Number(leadData?.communication_status_id) !== 2 && (
            <>
              <Col span={6}>
                {renderField("Counselling", leadData?.counsel || "Not Given")}
              </Col>
              {(leadData?.counsel === "Given" ||
                leadData?.counsel === "Demo Scheduled") && (
                <Col span={6}>
                  {renderField(
                    "Counselling Type",
                    leadData?.counsel_type || "-",
                  )}
                </Col>
              )}
              <Col span={6}>
                {(() => {
                  const tempVisual = getLeadTempVisual(
                    leadData?.lead_status_id || leadData?.lead_status,
                  );
                  return renderField(
                    "Lead Temperature",
                    leadData?.lead_status || "-",
                    tempVisual?.icon,
                    tempVisual?.color || "#64748b",
                  );
                })()}
              </Col>
              <Col span={6}>
                {renderField(
                  "Expected Join Date",
                  formatDateTime(leadData.expected_join_date, "DD MMM YYYY"),
                )}
              </Col>
            </>
          )}
          <Col span={6}>
            {renderField(
              "Lead Score",
              leadData?.lead_score !== null &&
                leadData?.lead_score !== undefined
                ? `${leadData.lead_score} / 100`
                : "-",
            )}
          </Col>
        </Row>
      </div>

      {/* 5. Follow-Up Planning */}
      <div style={cardStyle}>
        <HeaderTitle
          icon={<MdEventNote size={18} color="#2563eb" />}
          title="Follow-Up Planning"
        />
        <Row gutter={[24, 12]}>
          <Col span={6}>
            {renderField(
              "Next Follow-up Date",
              formatDateTime(leadData.next_follow_up_date, "DD MMM YYYY"),
              <FiCalendar size={14} />,
            )}
          </Col>
          <Col span={6}>
            {renderField(
              "Next Follow-up Time",
              leadData?.next_followup_time &&
                leadData.next_followup_time !== "0001-01-01T00:00:00" &&
                !String(leadData.next_followup_time).startsWith("0001")
                ? moment(leadData.next_followup_time, "HH:mm:ss").format(
                    "hh:mm A",
                  ) !== "Invalid date"
                  ? moment(leadData.next_followup_time, "HH:mm:ss").format(
                      "hh:mm A",
                    )
                  : moment(leadData.next_followup_time).format("hh:mm A")
                : "-",
              <FiClock size={14} />,
            )}
          </Col>
          <Col span={12}>
            {renderField("Remarks", leadData?.comments || "-")}
          </Col>
        </Row>
      </div>

      {/* 6. Follow-Up History */}
      <div style={cardStyle}>
        <HeaderTitle
          icon={<MdEventNote size={18} color="#2563eb" />}
          title="Followup History"
        />
        {loading && !leadData?.history ? (
          <div style={{ textAlign: "center", padding: "20px" }}>
            <Spin />
          </div>
        ) : leadData?.history?.length > 0 ? (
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
            {[...leadData.history]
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

                      {item.status && (
                        <div style={{ marginTop: "10px" }}>
                          <p className="leadfollowup_qualitystatus_text">
                            <span
                              style={{
                                fontWeight: 600,
                                color: "gray",
                              }}
                            >
                              Status:
                            </span>{" "}
                            {item.status === 1
                              ? "Details Shared"
                              : item.status === 2
                                ? "Details Not Shared"
                                : "CNA"}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        ) : (
          <Empty description="No follow-up history found" />
        )}
      </div>

      <CustomerHistory
        customerId={selectedCustomerId}
        isOpen={isOpenCustomerHistoryDrawer}
        onClose={() => {
          setIsOpenCustomerHistoryDrawer(false);
          setSelectedCustomerId(null);
        }}
      />
    </div>
  );
}
