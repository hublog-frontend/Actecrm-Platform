import React, { useEffect, useState } from "react";
import { Avatar, Drawer, Empty, Skeleton, Tag, Timeline } from "antd";
import moment from "moment";
import { LuCircleCheck, LuTarget, LuUserCog } from "react-icons/lu";
import { FaRegCircleXmark, FaUserLarge } from "react-icons/fa6";
import { PiClockCounterClockwiseBold } from "react-icons/pi";
import { getUserTrack } from "../ApiService/action";
import { CommonMessage } from "../Common/CommonMessage";

const getStatusBadgeStyle = (actionType, status) => {
  if (actionType === "CREATED" || status === "User Activated") {
    return {
      color: "#15803d",
      bg: "#f0fdf4",
      border: "#bbf7d0",
    };
  }
  if (status === "User Deactivated") {
    return {
      color: "#b91c1c",
      bg: "#fef2f2",
      border: "#fecaca",
    };
  }
  if (actionType === "TARGET_UPDATED") {
    return {
      color: "#1d4ed8",
      bg: "#eff6ff",
      border: "#bfdbfe",
    };
  }
  return {
    color: "#5b69ca",
    bg: "#eef0ff",
    border: "#c7d2fe",
  };
};

const getTimelineDot = (actionType, status) => {
  if (actionType === "CREATED" || status === "User Activated") {
    return <LuCircleCheck size={16} style={{ color: "#16a34a" }} />;
  }
  if (status === "User Deactivated") {
    return <FaRegCircleXmark size={15} style={{ color: "#dc2626" }} />;
  }
  if (actionType === "TARGET_UPDATED") {
    return <LuTarget size={16} style={{ color: "#2563eb" }} />;
  }
  return <LuUserCog size={16} style={{ color: "#5b69ca" }} />;
};

const formatActorLabel = (item) => {
  if (item.updated_by_view_user_id && item.updated_by_name) {
    return `${item.updated_by_view_user_id} - ${item.updated_by_name}`;
  }
  if (item.updated_by_name) return item.updated_by_name;
  if (item.updated_by) return item.updated_by;
  return "System";
};

export default function UserTrackDrawer({ isOpen, onClose, user }) {
  const [loading, setLoading] = useState(false);
  const [trackList, setTrackList] = useState([]);

  useEffect(() => {
    if (isOpen && user) {
      fetchUserTrack(user);
    } else {
      setTrackList([]);
    }
  }, [isOpen, user]);

  const fetchUserTrack = async (targetUser) => {
    setLoading(true);
    try {
      const response = await getUserTrack({
        id: targetUser.id,
        user_id: targetUser.user_id,
      });
      setTrackList(response?.data?.data || []);
    } catch (error) {
      setTrackList([]);
      CommonMessage(
        "error",
        error?.response?.data?.details || "Failed to load user track history",
      );
    } finally {
      setLoading(false);
    }
  };

  const timelineItems = trackList.map((item) => {
    const badgeStyle = getStatusBadgeStyle(item.action_type, item.status);
    const changes = Array.isArray(item?.details?.changes)
      ? item.details.changes
      : [];
    const summary = item?.details?.summary || "";
    const isCreate = item.action_type === "CREATED";

    return {
      key: item.id,
      dot: getTimelineDot(item.action_type, item.status),
      children: (
        <div className="users_track_item_card">
          <div className="users_track_item_header">
            <Tag
              style={{
                color: badgeStyle.color,
                backgroundColor: badgeStyle.bg,
                borderColor: badgeStyle.border,
                fontWeight: 600,
                fontSize: "11px",
                borderRadius: "999px",
                margin: 0,
              }}
            >
              {item.status}
            </Tag>
            <span className="users_track_date">
              {item.updated_at
                ? moment(item.updated_at).format("DD/MM/YYYY hh:mm A")
                : "-"}
            </span>
          </div>

          <div className="users_track_actor_row">
            <span className="users_track_actor_label">
              {isCreate ? "Created By:" : "Updated By:"}
            </span>
            <span className="users_track_actor_value">
              {formatActorLabel(item)}
            </span>
          </div>

          {summary && <div className="users_track_summary">{summary}</div>}

          {changes.length > 0 && (
            <div className="users_track_changes_box">
              <div className="users_track_changes_title">
                {isCreate ? "Initial Details:" : "Changes Made:"}
              </div>

              {changes.map((change, idx) => {
                const hasAddedRemoved =
                  (Array.isArray(change.added) && change.added.length > 0) ||
                  (Array.isArray(change.removed) && change.removed.length > 0);

                return (
                  <div
                    key={`${change.field || idx}-${idx}`}
                    className="users_track_change_row"
                  >
                    <span className="users_track_change_field">
                      {change.label}:
                    </span>

                    {hasAddedRemoved ? (
                      <div className="users_track_diff_chips">
                        {change.added?.map((val, aIdx) => (
                          <span
                            key={`add-${aIdx}`}
                            className="users_track_chip_added"
                          >
                            + {val}
                          </span>
                        ))}
                        {change.removed?.map((val, rIdx) => (
                          <span
                            key={`rem-${rIdx}`}
                            className="users_track_chip_removed"
                          >
                            - {val}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <div className="users_track_change_values">
                        {!isCreate &&
                          change.old_value !== undefined &&
                          change.old_value !== null && (
                            <>
                              <span className="users_track_old_val">
                                {change.old_value}
                              </span>
                              <span className="users_track_arrow">➔</span>
                            </>
                          )}
                        <span
                          className={
                            change.new_value === "In-Active"
                              ? "users_track_old_val"
                              : "users_track_new_val"
                          }
                        >
                          {change.new_value || "-"}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ),
    };
  });

  return (
    <Drawer
      title={
        <div className="users_track_drawer_title_row">
          <div className="users_track_drawer_title_left">
            <PiClockCounterClockwiseBold size={18} color="#5b69ca" />
            <span>User Activity Track</span>
          </div>
          {!loading && (
            <span className="users_track_count_pill">
              {trackList.length}{" "}
              {trackList.length === 1 ? "Update" : "Updates"}
            </span>
          )}
        </div>
      }
      open={isOpen}
      onClose={onClose}
      width={560}
      className="users_track_drawer"
    >
      {user && (
        <div className="users_track_user_banner">
          <Avatar
            src={user.profile_image}
            icon={!user.profile_image && <FaUserLarge size={14} />}
            size={38}
            style={{
              backgroundColor: user.profile_image ? "transparent" : "#eef0ff",
              color: "#5b69ca",
              border: "1px solid #e2e8f0",
              flexShrink: 0,
            }}
          />
          <div className="users_track_user_meta">
            <div className="users_track_user_name">{user.user_name || "-"}</div>
            <div className="users_track_user_sub">
              <span>{user.view_user_id || user.user_id}</span>
              {user.branch_name ? <span>• {user.branch_name}</span> : null}
            </div>
          </div>
          <Tag
            className={`role-status-tag ${
              user.is_active === 1 ? "role-status-active" : "role-status-inactive"
            }`}
            style={{ margin: 0 }}
          >
            <span className="role-status-dot" />
            {user.is_active === 1 ? "Active" : "In-Active"}
          </Tag>
        </div>
      )}

      <div className="users_track_timeline_container">
        {loading ? (
          <div className="users_track_skeleton_wrap">
            {[1, 2, 3].map((item) => (
              <div key={item} className="users_track_skeleton_card">
                <Skeleton active paragraph={{ rows: 3 }} title={{ width: "45%" }} />
              </div>
            ))}
          </div>
        ) : trackList.length === 0 ? (
          <div className="users_track_empty_state">
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={
                <div>
                  <div style={{ fontWeight: 600, color: "#334155" }}>
                    No track history available yet
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "#64748b",
                      marginTop: "4px",
                    }}
                  >
                    Updates, role/branch changes, target assignments, and status
                    changes will be logged here.
                  </div>
                </div>
              }
            />
          </div>
        ) : (
          <Timeline items={timelineItems} />
        )}
      </div>
    </Drawer>
  );
}
