import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import LiveLead from "./LiveLeads";
import { getLeadType } from "../ApiService/action";
import { enrichLeadTypesWithIcons } from "./leadTypeVisuals";
import {
  storeLiveLeadFilterType,
  storeLiveLeadSearchValue,
  storeLiveLeadSelectedDates,
} from "../Redux/Slice";

export default function LiveLeadsPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const permissions = useSelector((state) => state.userpermissions);
  const [leadTypeOptions, setLeadTypeOptions] = useState([]);

  useEffect(() => {
    if (permissions.length >= 1) {
      if (
        !permissions.includes("Lead Manager Page") ||
        !permissions.includes("Add Lead Button")
      ) {
        navigate("/dashboard", { replace: true });
      }
    }
  }, [permissions, navigate]);

  useEffect(() => {
    const todayFormatted = moment(new Date()).format("YYYY-MM-DD");
    dispatch(storeLiveLeadFilterType(1));
    dispatch(storeLiveLeadSelectedDates([todayFormatted, todayFormatted]));
    dispatch(storeLiveLeadSearchValue(null));

    const fetchLeadTypes = async () => {
      try {
        const res = await getLeadType();
        setLeadTypeOptions(enrichLeadTypesWithIcons(res?.data?.result || []));
      } catch (error) {
        setLeadTypeOptions([]);
        console.log("lead type error", error);
      }
    };
    fetchLeadTypes();
  }, [dispatch]);

  const handleLiveLeadCountChange = (count) => {
    window.dispatchEvent(
      new CustomEvent("liveLeadCountUpdated", { detail: Number(count || 0) }),
    );
  };

  return (
    <div style={{ padding: "0 4px" }}>
      <LiveLead
        activePage="live_leads"
        setLiveLeadCount={handleLiveLeadCountChange}
        leadTypeOptions={leadTypeOptions}
        refreshLeads={() => {}}
        refreshLeadFollowUp={() => {}}
        refreshJunkLeads={() => {}}
        refreshAssignLeads={() => {}}
        onPickLead={(itemData) => {
          navigate("/presales", { state: { pickLeadItem: itemData } });
        }}
      />
    </div>
  );
}
