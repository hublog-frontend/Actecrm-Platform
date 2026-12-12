import React from "react";
import { useNavigate, useParams } from "react-router-dom";
import OnlineTestRunner from "./OnlineTestRunner";

export default function CrmUserTestPage() {
  const { testCode } = useParams();
  const navigate = useNavigate();

  const loginUser = JSON.parse(
    localStorage.getItem("loginUserDetails") || "{}",
  );

  return (
    <OnlineTestRunner
      testCode={testCode}
      participantType="crm_user"
      crmUser={loginUser}
      embedded={false}
      onExit={() => navigate("/assessments")}
    />
  );
}
