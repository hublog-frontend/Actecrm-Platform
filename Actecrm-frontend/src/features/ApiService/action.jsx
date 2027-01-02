import React from "react";
import axios from "axios";
import { isTokenExpired, ShowModal } from "./SessionHandler";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use(
  (config) => {
    const AccessToken = localStorage.getItem("AccessToken");
    // const AccessToken =
    //   "eyJhbGciOiJodHRwOi8vd3d3LnczLm9yZy8yMDAxLzA0L3htbGRzaWctbW9yZSNobWFjLXNoYTI1NiIsInR5cCI6IkpXVCJ9.eyJlbWFpbCI6ImF6aGFyQGV4YW1wbGUuY29tIiwidXNlcklkIjoxMDA0LCJyb2xlIjoiQURNSU4iLCJzdWIiOjEwMDQsIm5iZiI6MTcyMjIzMzE1MS4wLCJpYXQiOjE3MjIyMzMxNTEuMCwiaXNzIjoiaHR0cDovL2xvY2FsaG9zdDo0NDMwMC8iLCJhdWQiOiJzZWN1cmVhcGl1c2VyIiwiZXhwIjoxNzIyMzE5NTUxLjB9.hlN8tu-TXh2lqS9PpMrhyKB0pHVZwV7cjK61hJq_JFE";
    if (AccessToken) {
      const expired = isTokenExpired(AccessToken);
      if (expired === true) {
        ShowModal();
        return Promise.reject(new Error("Token is expired"));
      }
      config.headers.Authorization = `Bearer ${AccessToken}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);
// const apiFetch = async (endPoint, options = {}) => {
//   const headers = {
//     ...(options.body instanceof FormData
//       ? {}
//       : { "Content-Type": "application/json" }),
//     ...options.headers,
//   };

//   headers.Authorization = `Bearer ${""}`;

//   try {
//     const response = await fetch(
//       `${import.meta.env.VITE_API_URL}/${endPoint}`,
//       {
//         ...options,
//         headers,
//       },
//     );
//     return await response.json();
//   } catch (error) {
//     throw error;
//   }
// };

// const apii = {
//   get: (url) => apiFetch(url),

//   post: (url, payload) =>
//     apiFetch(url, {
//       method: "POST",
//       body: JSON.stringify(payload),
//     }),

//   put: (url, payload) =>
//     apiFetch(url, {
//       method: "PUT",
//       body: JSON.stringify(payload),
//     }),
// };

// const getPractice = async () => {
//   try {
//     const response = await apii.get("");
//     return response;
//   } catch (error) {
//     throw error;
//   }
// };

//login api
export const LoginApi = async (payload) => {
  try {
    const response = await api.post("/api/login", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const changePassword = async (payload) => {
  try {
    const response = await api.put("/api/changePassword", payload);
    return response;
  } catch (error) {
    throw error;
  }
};
// users api's
export const createUser = async (payload) => {
  try {
    const response = await api.post("/api/addUser", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUsers = async (payload, config = {}) => {
  try {
    const response = await api.post("/api/getUsers", payload, config);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateUser = async (payload) => {
  try {
    const response = await api.put("/api/updateUser", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateProfileImage = async (payload) => {
  try {
    const response = await api.put("/api/updateProfileImage", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const setUserTarget = async (payload) => {
  try {
    const response = await api.post("/api/setTarget", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUserTrack = async (params) => {
  try {
    const response = await api.get("/api/getUserTrack", { params });
    return response;
  } catch (error) {
    throw error;
  }
};
// region and branch api's
export const createRegion = async (payload) => {
  try {
    const response = await api.post("/api/addRegion", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateRegion = async (payload) => {
  try {
    const response = await api.put("/api/updateRegion", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const createBranch = async (payload) => {
  try {
    const response = await api.post("/api/addBranches", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateBranch = async (payload) => {
  try {
    const response = await api.put("/api/updateBranches", payload);
    return response;
  } catch (error) {
    throw error;
  }
};
export const getRegions = async (payload) => {
  try {
    const response = await api.get("/api/getRegion", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBranches = async (payload) => {
  try {
    const response = await api.get("/api/getBranches", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAllBranches = async (payload) => {
  try {
    const response = await api.get("/api/getAllBranches", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBranchManagers = async (payload) => {
  try {
    const response = await api.get("/api/getBranchManagers", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const assignBranchManager = async (payload) => {
  try {
    const response = await api.post("/api/assignBranchManager", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateBranchManager = async (payload) => {
  try {
    const response = await api.put("/api/updateBranchManager", payload);
    return response;
  } catch (error) {
    throw error;
  }
};
// trainer api's
export const createTechnology = async (payload) => {
  try {
    const response = await api.post("/api/addTechnologies", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTechnologies = async (payload) => {
  try {
    const response = await api.post(
      "/api/getTechnologies",
      payload ? payload : {},
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTechnology = async (payload) => {
  try {
    const response = await api.put("/api/updateTechnologies", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateBulkTechnology = async (payload) => {
  try {
    const response = await api.post("/api/bulkInsert", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteTechnology = async (course_id) => {
  try {
    const response = await api.delete(`/api/deleteTechnologies/${course_id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const approveTechnology = async (payload) => {
  try {
    const response = await api.post("/api/approveTechnology", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const mergeTechnologies = async (payload) => {
  try {
    const response = await api.post("/api/mergeTechnologies", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBatches = async (payload) => {
  try {
    const response = await api.get("/api/getBatches", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getExperience = async (payload) => {
  try {
    const response = await api.get("/api/getExperience", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const createTrainerSkill = async (payload) => {
  try {
    const response = await api.post("/api/addSkills", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerSkills = async (payload) => {
  try {
    const response = await api.get("/api/getSkills", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainers = async (payload) => {
  try {
    const response = await api.post("/api/getTrainers", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerById = async (trainer_id) => {
  try {
    const response = await api.get(
      `/api/getTrainerById?trainer_id=${trainer_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerBanks = async (trainer_id) => {
  try {
    const response = await api.get(
      `/api/getTrainerBanks?trainer_id=${trainer_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const createTrainer = async (payload) => {
  try {
    const response = await api.post("/api/addTrainer", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTrainer = async (payload) => {
  try {
    const response = await api.put("/api/updateTrainer", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const trainerStatusUpdate = async (payload) => {
  try {
    const response = await api.put("/api/updateStatus", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendTrainerFormEmail = async (payload) => {
  try {
    const response = await api.post("/api/sendMail", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

// trainer payment api's
export const insertTrainerPaymentRequest = async (payload) => {
  try {
    const response = await api.post("/api/requestPaymentV1", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTrainerPaymentRequestForm = async (payload) => {
  try {
    const response = await api.post("/api/requestForUnpaid", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const insertTrainerPaymentDirectlyToPaid = async (payload) => {
  try {
    const response = await api.post(
      "/api/insertTrainerPaymentDirectlyToPaid",
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerPaymentRequestForm = async (payment_id) => {
  try {
    const response = await api.get(
      `/api/getPaymentById?payment_id=${payment_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const acknowledgeClassCompletion = async (payload) => {
  try {
    const response = await api.post("/api/acknowledgeClassCompletion", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTrainerPaymentRequest = async (payload) => {
  try {
    const response = await api.put("/api/updateStudentStatus", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCustomersByTrainerId = async (payload) => {
  try {
    const response = await api.post(`/api/getStudents`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerPayments = async (payload) => {
  try {
    const response = await api.post("/api/getPayments", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerPaymentsById = async (trainer_payment_id) => {
  try {
    const response = await api.get(
      `/api/getPaymentById?payment_id=${trainer_payment_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const addTrainerPaymentTransaction = async (payload) => {
  try {
    const response = await api.post(
      "/api/addTrainerPaymentTransaction",
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const verifyTrainerPaymentTransaction = async (payload) => {
  try {
    const response = await api.post(
      "/api/verifyTrainerPaymentTransaction",
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};
//-------new----------
export const createTrainerPaymentTransaction = async (payload) => {
  try {
    const response = await api.put("/api/financeJuniorApprove", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTrainerPaymentStatus = async (payload) => {
  try {
    const response = await api.post("/api/updateTrainerPaymentStatus", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const approveTrainerPaymentTransaction = async (payload) => {
  try {
    const response = await api.post("/api/approveTrainerPayment", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const rejectTrainerPaymentApproval = async (payload) => {
  try {
    const response = await api.put(
      "/api/rejectTrainerPaymentApproval",
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const rejectTrainerPayment = async (payload) => {
  try {
    const response = await api.put("/api/rejectTrainerPayment", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTrainerPaymentTransaction = async (payload) => {
  try {
    const response = await api.put("/api/updateTrainerPayment", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const completeTrainerPaymentTransaction = async (payload) => {
  try {
    const response = await api.put("/api/completeRequest", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const moveTrainerPaymentToPaid = async (payload) => {
  try {
    const response = await api.put("/api/moveToPaid", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getNonClaimBatches = async (trainer_id) => {
  try {
    const response = await api.get(
      `/api/getNonClaimBatches?trainer_id=${trainer_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteTrainerPaymentRequest = async (trainer_payment_id) => {
  try {
    const response = await api.delete(
      `/api/deleteRequest?trainer_payment_id=${trainer_payment_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const viewTrainerPayslip = async (payload) => {
  try {
    const response = await api.post(`/api/viewPayslip`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerPaymentBankSheet = async (payload) => {
  try {
    const response = await api.post(`/api/getTrainerPaymentBankSheet`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteTrainerPayment = async (payload) => {
  try {
    const response = await api.delete("/api/deleteTrainerPayment", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};
// lead api's
export const getAllAreas = async (payload) => {
  try {
    const response = await api.get("/api/getAreas", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const createArea = async (payload) => {
  try {
    const response = await api.post("/api/insertArea", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainingMode = async (payload) => {
  try {
    const response = await api.get("/api/getTrainingMode", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPriority = async (payload) => {
  try {
    const response = await api.get("/api/getPriority", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeadType = async (payload) => {
  try {
    const response = await api.get("/api/getLeadType", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeadStatus = async (payload) => {
  try {
    const response = await api.get("/api/getStatus", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeadSubCategory = async (payload) => {
  try {
    const response = await api.get("/api/getLeadSubCategory", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeadResponseStatus = async (payload) => {
  try {
    const response = await api.get("/api/getResponseStatus", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBatchTrack = async (payload) => {
  try {
    const response = await api.get("/api/getBatchTrack", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const leadEmailAndMobileValidator = async (payload) => {
  try {
    const response = await api.get("/api/checkEmailMblExists", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const createLead = async (payload) => {
  try {
    const response = await api.post("/api/insertLead", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateLead = async (payload) => {
  try {
    const response = await api.put("/api/updateLead", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const leadReEntry = async (payload) => {
  try {
    const response = await api.post("/api/leadReEntry", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const leadSelfAssign = async (payload) => {
  try {
    const response = await api.post("/api/leadSelfAssign", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeads = async (payload) => {
  try {
    const response = await api.post("/api/getLeadsV1", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeadById = async (lead_id) => {
  try {
    const response = await api.get(`/api/getLeadById?lead_id=${lead_id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const downloadLeads = async (payload) => {
  try {
    const response = await api.post("/api/downloadLeads", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const globalFilter = async (value) => {
  try {
    const response = await api.get(`/api/globalFilter?filter=${value}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const assignLead = async (payload) => {
  try {
    const response = await api.put("/api/assignLead", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const acknowledgeLead = async (payload) => {
  try {
    const response = await api.post("/api/acknowledgeLead", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeadsCountByUserIds = async (payload) => {
  try {
    const response = await api.post("/api/getLeadCountByUser", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLiveLeadCountOnly = async (payload) => {
  try {
    const response = await api.post("/api/getLeadCount", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeadFollowUps = async (payload) => {
  try {
    const response = await api.post("/api/getLeadFollowUps", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const downloadLeadFollowUps = async (payload) => {
  try {
    const response = await api.post("/api/downloadLeadFollowUps", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateFollowUp = async (payload) => {
  try {
    const response = await api.put("/api/updateFollowUp", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getLeadFollowUpsCountByUserIds = async (payload) => {
  try {
    const response = await api.post("/api/getFollowupCountByUser", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBanks = async (region_id, payment_mode) => {
  try {
    const response = await api.get(
      `/api/getBanks?region_id=${region_id}&payment_mode=${payment_mode}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const leadPayment = async (payload) => {
  try {
    const response = await api.post("/api/createPayment", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendPaymentInvoiceByEmail = async (payload) => {
  try {
    const response = await api.post("/api/sendInvoicePdf", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const moveToInterested = async (payload) => {
  try {
    const response = await api.post("/api/dormantToInterested", payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//live leads
export const getLiveLeads = async (payload) => {
  try {
    const response = await api.post("/api/getWebsiteLead", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

//direct leads
export const insertDirectLead = async (payload) => {
  try {
    const response = await api.post("/api/insertDirectLead", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getDirectLeads = async (payload) => {
  try {
    const response = await api.post("/api/getDirectLeads", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const assignDirectLead = async (payload) => {
  try {
    const response = await api.put("/api/assignDirectLead", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateDirectLeadActivity = async (payload) => {
  try {
    const response = await api.put("/api/updateDirectLeadActivity", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateDirectLeadCounselling = async (payload) => {
  try {
    const response = await api.put("/api/updateDirectLeadCounselling", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const assignLiveLead = async (payload) => {
  try {
    const response = await api.put("/api/assignLiveLead", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateWebsiteLeadActivity = async (payload) => {
  try {
    const response = await api.put("/api/updateLeadActivity", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const liveLeadManualAssign = async (payload) => {
  try {
    const response = await api.put("/api/manualAssign", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getManualAssignLeads = async (payload) => {
  try {
    const response = await api.post("/api/getAssignedLeads", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateLiveLeadStatus = async (payload) => {
  try {
    const response = await api.put("/api/updateLeadStatus", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const moveLiveLeadToJunk = async (payload) => {
  try {
    const response = await api.put("/api/updateJunkValue", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getJunkLeads = async (payload) => {
  try {
    const response = await api.post("/api/getJunkLeads", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteJunkLeads = async (payload) => {
  try {
    const response = await api.put("/api/moveToTrash", payload);
    return response;
  } catch (error) {
    throw error;
  }
};
// customers api's
export const getCustomers = async (payload) => {
  try {
    const response = await api.post("/api/getCustomersV1", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAdmissions = async (payload) => {
  try {
    const response = await api.post("/api/getAdmissions", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const accountsOverallCounts = async (payload) => {
  try {
    const response = await api.post("/api/accountsOverallCounts", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPendingFeesCustomers = async (payload) => {
  try {
    const response = await api.post("/api/pendingFeesListV1", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPaymentRecievedList = async (payload) => {
  try {
    const response = await api.post("/api/recievedList", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getRefundCustomers = async (payload) => {
  try {
    const response = await api.post(`/api/refundList`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCustomersPaymentHistory = async (lead_id) => {
  try {
    const response = await api.get(`/api/getPaymentHistory/${lead_id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPendingFeesCustomersCount = async (payload) => {
  try {
    const response = await api.post("/api/getPendingFeesCount", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendCustomerFormEmail = async (payload) => {
  try {
    const response = await api.post("/api/sendCustomerMail", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendCustomerWelcomeEmail = async (payload) => {
  try {
    const response = await api.post("/api/sendWelcomeMail", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendCustomerPaymentVerificationEmail = async (payload) => {
  try {
    const response = await api.post("/api/sendPaymentMail", payload);
    return response;
  } catch (error) {
    throw error;
  }
};
export const getCustomerById = async (customer_id) => {
  try {
    const response = await api.get(
      `/api/getCustomerById?customer_id=${customer_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendOtpToCustomer = async (payload) => {
  try {
    const response = await api.post("/api/otpSend", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const verifyCustomerOtp = async (payload) => {
  try {
    const response = await api.post("/api/verifyOTP", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateCustomer = async (payload) => {
  try {
    const response = await api.put("/api/updateCustomer", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateCustomerStatus = async (payload) => {
  try {
    const response = await api.put("/api/updateCustomerStatus", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const inserCustomerTrack = async (payload) => {
  try {
    const response = await api.post("/api/insertCusTrack", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const verifyCustomerPayment = async (payload) => {
  try {
    const response = await api.put("/api/verifyPayment", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const rejectCustomerPayment = async (payload) => {
  try {
    const response = await api.put("/api/paymentReject", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const viewPaymentInvoice = async (payload) => {
  try {
    const response = await api.post("/api/viewInvoicePdf", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateCustomerPaymentTransaction = async (payload) => {
  try {
    const response = await api.put("/api/updatePayment", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const verifyCustomer = async (payload) => {
  try {
    const response = await api.put("/api/verifyStudent", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const assignTrainerForCustomer = async (payload) => {
  try {
    const response = await api.post("/api/trainerAssign", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTrainerForCustomer = async (payload) => {
  try {
    const response = await api.put("/api/updateCustomerTrainer", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAssignTrainerHistoryForCustomer = async (payload) => {
  try {
    const response = await api.get("/api/getTrainerHistory", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCustomerByTrainerId = async (payload) => {
  try {
    const response = await api.get("/api/getCusByTrainer", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const verifyTrainerForCustomer = async (payload) => {
  try {
    const response = await api.put("/api/verifyTrainer", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const rejectTrainerForCustomer = async (payload) => {
  try {
    const response = await api.put("/api/rejectTrainer", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTrainerCoordination = async (payload) => {
  try {
    const response = await api.put("/api/updateTrainerCoordination", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const classScheduleForCustomer = async (payload) => {
  try {
    const response = await api.put("/api/classSchedule", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateClassGoingForCustomer = async (payload) => {
  try {
    const response = await api.put("/api/updateClassGiong", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updatefeedbackForCustomer = async (payload) => {
  try {
    const response = await api.put("/api/updateReview", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const verifyReview = async (payload) => {
  try {
    const response = await api.put("/api/verifyReview", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const generateCertForCustomer = async (payload) => {
  try {
    const response = await api.post("/api/generateCertificate", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateCertForCustomer = async (payload) => {
  try {
    const response = await api.put("/api/updateCertificate", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const viewPreCertForCustomer = async (payload) => {
  try {
    const response = await api.post("/api/preCertificate", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const viewCertForCustomer = async (payload) => {
  try {
    const response = await api.get("/api/getCertificate", { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendCustomerCertificate = async (payload) => {
  try {
    const response = await api.post("/api/sendCustomerCertificate", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCustomerFullHistory = async (customerid) => {
  try {
    const response = await api.get(
      `/api/getCustomerHistory?customer_id=${customerid}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

//payment api's
export const paymentMasterUpdate = async (payload) => {
  try {
    const response = await api.put("/api/updatePaymentMaster", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const customerDuePayment = async (payload) => {
  try {
    const response = await api.post("/api/partPayment", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const revertCustomerDuePayment = async (payload) => {
  try {
    const response = await api.post("/api/revertCustomerPaymentTrans", payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//email template
export const createEmailTemplate = async (payload) => {
  try {
    const response = await api.post("/api/addTemplate", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getEmailTemplates = async (user_id) => {
  try {
    const response = await api.get(`/api/getTemplates?user_id=${user_id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateEmailTemplate = async (payload) => {
  try {
    const response = await api.put("/api/updateTemplate", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteEmailTemplates = async (payload) => {
  try {
    const response = await api.delete("/api/deleteTemplate", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendEmailToCustomer = async (payload) => {
  try {
    const response = await api.post("/api/emailSend", payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//settings
//group api's
export const insertGroup = async (payload) => {
  try {
    const response = await api.post("/api/insertGroups", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateGroup = async (payload) => {
  try {
    const response = await api.put("/api/updateGroup", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getGroups = async () => {
  try {
    const response = await api.get(`/api/getGroups`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteGroup = async (groupId) => {
  try {
    const response = await api.delete(`/api/deleteGroup?group_id=${groupId}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const assignUsersToGroup = async (payload) => {
  try {
    const response = await api.post("/api/insertUserGroup", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUsersByGroupId = async (payload) => {
  try {
    const response = await api.get("/api/getUserGroupById", {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

//role api's
export const insertRole = async (payload) => {
  try {
    const response = await api.post("/api/insertRoles", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateRole = async (payload) => {
  try {
    const response = await api.put("/api/updateRole", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getRoles = async (payload) => {
  try {
    const response = await api.get(`/api/getRoles`, { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteRole = async (roleId) => {
  try {
    const response = await api.delete(`/api/deleteRole?role_id=${roleId}`);
    return response;
  } catch (error) {
    throw error;
  }
};

//permissions api's
export const getAllPermissions = async () => {
  try {
    const response = await api.get(`/api/getPermissions`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getRolePermissionsByRoleId = async (role_id) => {
  try {
    const response = await api.get(
      `/api/getRolePermissionsById?role_id=${role_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const insertRolePermissions = async (payload) => {
  try {
    const response = await api.post("/api/insertRolePermissions", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUserPermissions = async (payload) => {
  try {
    const response = await api.post("/api/getUserPermissions", payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUserDownline = async (user_id) => {
  try {
    const response = await api.get(`/api/getUsersDownline?user_id=${user_id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAllDownlineUsers = async (user_ids) => {
  const payload = {
    user_ids: Array.isArray(user_ids) ? user_ids : [user_ids],
  };
  console.log("payload", payload);

  try {
    const response = await api.post(`/api/getMultiUsers`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUsersByRole = async (payload) => {
  try {
    const response = await api.post(`/api/getHRUsers`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUsersByTheirRole = async (payload) => {
  try {
    const response = await api.post(`/api/getUsersByRoleId`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//dashboard api's
export const updateDashboardDates = async (payload) => {
  try {
    const response = await api.post(`/api/updateDashboardSettings`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getDashboardDates = async (user_id) => {
  try {
    const response = await api.get(
      `/api/getDashboardCompounds?user_id=${user_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};
export const getScoreBoard = async (payload) => {
  try {
    const response = await api.post(`/api/getScoreBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUserWiseScoreBoard = async (payload) => {
  try {
    const response = await api.post(`/api/getUserWiseScoreBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const downloadUserWiseSalesCounts = async (payload) => {
  try {
    const response = await api.post(`/api/downloadUserWiseScoreBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getUserWiseLeadCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getUserWiseLeadCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const downloadUserWiseLeadCounts = async (payload) => {
  try {
    const response = await api.post(`/api/downloadUserWiseLeads`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBranchWisePerformance = async (payload) => {
  try {
    const response = await api.post(`/api/getBranchWiseAnalysis`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBranchWiseLeadCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getBranchWiseLeadCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBranchWiseScoreBoard = async (payload) => {
  try {
    const response = await api.post(`/api/getBranchWiseScoreBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getRegionWisePerformance = async (payload) => {
  try {
    const response = await api.post(`/api/getRegionWiseAnalysis`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getRegionWiseLeadCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getRegionWiseLeadCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getRegionWiseScoreBoard = async (payload) => {
  try {
    const response = await api.post(`/api/getRegionWiseScoreBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTopPerformance = async (payload) => {
  try {
    const response = await api.post(`/api/getTopPerformance`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getRADashboard = async (payload) => {
  try {
    const response = await api.post(`/api/getRADashboard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getHRDashboard = async (payload) => {
  try {
    const response = await api.post(`/api/getHRDashboard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPostSaleDashboard = async (payload) => {
  try {
    const response = await api.post(`/api/postSalePerformance`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getFollowUpActionDashboard = async (payload) => {
  try {
    const response = await api.post(`/api/getFollowUpAction`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getWebsiteDashboard = async (payload) => {
  try {
    const response = await api.post(`/api/getWebsiteDashboard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getQualityDashboard = async (payload) => {
  try {
    const response = await api.post(`/api/qualityProductivity`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//bulk search api's
export const bulkSearch = async (payload) => {
  try {
    const response = await api.post(`/api/bulkSearch`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//table columns api's
export const getTableColumns = async (user_id) => {
  try {
    const response = await api.get(`/api/getPageColumns?user_id=${user_id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTableColumns = async (payload) => {
  try {
    const response = await api.post(`/api/updatePageColumns`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

//server api's
export const getServerRequest = async (payload) => {
  try {
    const response = await api.post(`/api/getServerRequest`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateServerStatus = async (payload) => {
  try {
    const response = await api.put(`/api/updateServerStatus`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const acknowledgeServerByCandidate = async (payload) => {
  try {
    const response = await api.put(`/api/addAcknowledgeServer`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateServerDetails = async (payload) => {
  try {
    const response = await api.post(`/api/awatingVerify`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const serverApprove = async (payload) => {
  try {
    const response = await api.put(`/api/serverApprove`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const serverPurchased = async (payload) => {
  try {
    const response = await api.put(`/api/serverPurchased`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const serverIssue = async (payload) => {
  try {
    const response = await api.put(`/api/serverIssued`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const serverRePurchase = async (payload) => {
  try {
    const response = await api.post(`/api/reServerPurchased`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPreviousServerHistory = async (payload) => {
  try {
    const response = await api.post(`/api/serverSummary`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const insertServerTrack = async (payload) => {
  try {
    const response = await api.post(`/api/insertServerTrack`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getServerHistory = async (server_id) => {
  try {
    const response = await api.get(
      `/api/getServerHistory?server_id=${server_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

// firebase notification api's
export const saveFirebaseToken = async (payload) => {
  try {
    const response = await api.post(`/api/save-token`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
export const sendNotification = async (payload) => {
  try {
    const response = await api.post(`/api/send-notification`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getNotifications = async (payload) => {
  try {
    const response = await api.get(`/api/getNotifications`, {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const readNotification = async (payload) => {
  try {
    const response = await api.put(`/api/readNotification`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

//reports
export const scoreBoardReports = async (payload) => {
  try {
    const response = await api.post(`/api/reportScoreBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getMonthwiseTotalCollectionReport = async (payload) => {
  try {
    const response = await api.post(`/api/monthWiseCollection`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const userwiseLeadsAnalysisReports = async (payload) => {
  try {
    const response = await api.post(`/api/reportUserWiseLead`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const userwisePerformanceReports = async (payload) => {
  try {
    const response = await api.post(`/api/reportUserWiseScoreBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const userwiseLeadSourceAnalysis = async (payload) => {
  try {
    const response = await api.post(`/api/getLeadSourceReport`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const regionwiseLeadsAnalysisReports = async (payload) => {
  try {
    const response = await api.post(`/api/regionReportDatewise`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const branchwiseLeadsAnalysisReports = async (payload) => {
  try {
    const response = await api.post(`/api/reportBranchWiseLeads`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const branchwiseSalesAnalysisReports = async (payload) => {
  try {
    const response = await api.post(`/api/reportBranchWiseScoreBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const hrPerformanceReport = async (payload) => {
  try {
    const response = await api.post(`/api/reportHRDashBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const raPerformanceReport = async (payload) => {
  try {
    const response = await api.post(`/api/reportRADashBoard`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const postSalePerformanceReport = async (payload) => {
  try {
    const response = await api.post(`/api/reportPostSale`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const topPerformingChannelReport = async (payload) => {
  try {
    const response = await api.post(`/api/getTopPerformingReport`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const paymentReport = async (payload) => {
  try {
    const response = await api.post(`/api/getRegionWiseFinance`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const transactionReport = async (payload) => {
  try {
    const response = await api.post(`/api/getTransactionWiseReport`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const annualReport = async (payload) => {
  try {
    const response = await api.post(`/api/annualReport`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCustomerFeesHistoryReport = async (payload) => {
  try {
    const response = await api.post(`/api/candidateFeesHistory`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const userwiseTransactionReport = async (payload) => {
  try {
    const response = await api.post(`/api/getUserwiseTransaction`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const serverReport = async (payload) => {
  try {
    const response = await api.post(`/api/getServerReport`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const ticketsReport = async (payload) => {
  try {
    const response = await api.post(`/api/getTicketReport`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const qualityReport = async (payload) => {
  try {
    const response = await api.post(`/api/reportUserWiseQuality`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//quality api's
export const addQualityComments = async (payload) => {
  try {
    const response = await api.post(`/api/updateQuality`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateQualityComments = async (payload) => {
  try {
    const response = await api.put(`/api/updateQualityFollowup`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCNAFolloups = async (payload) => {
  try {
    const response = await api.post(`/api/qualityLeadFollowUps`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//batch api's
export const createBatch = async (payload) => {
  try {
    const response = await api.post(`/api/createBatch`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCustomerBatches = async (payload) => {
  try {
    const response = await api.post(`/api/getCustomerBatches`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateBatch = async (payload) => {
  try {
    const response = await api.put(`/api/updateBatch`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const swapBatchToGroup = async (payload) => {
  try {
    const response = await api.put(`/api/swapBatchToGroup`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteBatch = async (batch_id) => {
  try {
    const response = await api.delete(`/api/deleteBatch?batch_id=${batch_id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getBatchStudents = async (payload) => {
  try {
    const response = await api.post(`/api/batchStudents`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

//helpdesk api's
export const checkTicketEmail = async (payload) => {
  try {
    const response = await api.post(`/api/validateEmail`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTicketCategories = async (payload) => {
  try {
    const response = await api.get(`/api/getCategories`, { params: payload });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTicketSubCategories = async (payload) => {
  try {
    const response = await api.get(`/api/getSubCategories`, {
      params: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const createTicket = async (payload) => {
  try {
    const response = await api.post(`/api/createTicket`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTicket = async (payload) => {
  try {
    const response = await api.put(`/api/updateTicket`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAllTickets = async (payload) => {
  try {
    const response = await api.post(`/api/getTickets`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateTicketStatus = async (payload) => {
  try {
    const response = await api.put(`/api/updateTicketStatus`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const ticketTrack = async (payload) => {
  try {
    const response = await api.post(`/api/ticketTrack`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTicketTracks = async (ticket_id) => {
  try {
    const response = await api.get(
      `/api/getTicketTracks?ticket_id=${ticket_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};
// lms email api'
export const sendLoginLink = async (payload) => {
  try {
    const response = await api.post(`/api/sendLoginLink`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getFeeHistory = async (payload) => {
  try {
    const response = await api.post(`/api/feeHistory`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerBankAccounts = async (payload) => {
  try {
    const response = await api.post(`/api/getTrainerBankAccounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//refund
export const addRefundCustomers = async (payload) => {
  try {
    const response = await api.post(`/api/addRefundCustomers`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getRefundCustomer = async (customer_id) => {
  try {
    const response = await api.get(
      `/api/getRefundCustomer?customer_id=${customer_id}`,
    );
    return response;
  } catch (error) {
    throw error;
  }
};
//placement
export const getPlacementSupport = async (payload) => {
  try {
    const response = await api.post(`/api/getPlacementSupport`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
//marketing
export const getLeadsOnly = async (payload) => {
  try {
    const response = await api.post(`/api/getLeadsOnly`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};
export const getWhatsAppTemplates = async () => {
  try {
    const response = await api.get(`/api/templates?activeOnly=true`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendWhatsAppTemplate = async (payload) => {
  try {
    const response = await api.post(`/api/sendSingleWhatsappMessage`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const createWhatsAppTemplate = async (payload) => {
  try {
    const response = await api.post(`/api/createWhatsAppTemplate`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendBulkWhatsAppTemplate = async (payload) => {
  try {
    const response = await api.post(`/api/sendBulkWhatsappMessage`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const updateWhatsAppTemplate = async (id, payload) => {
  try {
    const response = await api.put(
      `/api/updateWhatsAppTemplate/${id}`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const deleteWhatsAppTemplate = async (id, payload = {}) => {
  try {
    const response = await api.delete(`/api/deleteWhatsAppTemplate/${id}`, {
      data: payload,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getWhatsAppCampaignStatistics = async (params = {}) => {
  try {
    const response = await api.get("/api/whatsapp/campaigns/statistics", {
      params,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getWhatsAppCampaigns = async (params = {}) => {
  try {
    const response = await api.get("/api/whatsapp/campaigns", { params });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getWhatsAppCampaignById = async (id) => {
  try {
    const response = await api.get(`/api/whatsapp/campaigns/${id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getWhatsAppCampaignMessages = async (id, params = {}) => {
  try {
    const response = await api.get(`/api/whatsapp/campaigns/${id}/messages`, {
      params,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendWhatsAppCampaignFollowup = async (campaignId, payload) => {
  try {
    const response = await api.post(
      `/api/whatsapp/campaigns/${campaignId}/send-template`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendFollowupTemplate = async ({
  campaignId,
  templateId,
  statusFilter = ["Sent", "Delivered", "Read"],
  campaignName,
  values = {},
  mediaUrl = "",
  mediaFilename = "",
  selectedMobiles = null,
  ...rest
}) => {
  try {
    const targetCampaignId = campaignId || rest.campaign_id;
    const payload = {
      campaign_id: targetCampaignId,
      template_id: templateId || rest.template_id,
      status_filter: statusFilter ||
        rest.status_filter || ["Sent", "Delivered", "Read"],
      campaign_name: campaignName || rest.campaign_name,
      values,
      media_url: mediaUrl || rest.media_url || undefined,
      media_filename: mediaFilename || rest.media_filename || undefined,
      selected_mobile_numbers: selectedMobiles?.length
        ? selectedMobiles
        : rest.selected_mobile_numbers?.length
          ? rest.selected_mobile_numbers
          : undefined,
    };

    const response = await api.post(
      `/api/whatsapp/campaigns/${targetCampaignId}/send-template`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

// ==========================================
// Placement WhatsApp Campaigns APIs
// ==========================================

export const getPlacementWhatsAppCampaignStatistics = async (params = {}) => {
  try {
    const response = await api.get(
      "/api/whatsapp/placement/campaigns/statistics",
      { params },
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPlacementCampaignStats = getPlacementWhatsAppCampaignStatistics;

export const getPlacementWhatsAppCampaigns = async (params = {}) => {
  try {
    const response = await api.get("/api/whatsapp/placement/campaigns", {
      params,
    });
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPlacementCampaigns = getPlacementWhatsAppCampaigns;

export const getPlacementWhatsAppCampaignById = async (id) => {
  try {
    const response = await api.get(`/api/whatsapp/placement/campaigns/${id}`);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPlacementCampaignById = getPlacementWhatsAppCampaignById;

export const getPlacementWhatsAppCampaignMessages = async (id, params = {}) => {
  try {
    const response = await api.get(
      `/api/whatsapp/placement/campaigns/${id}/messages`,
      { params },
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPlacementCampaignMessages =
  getPlacementWhatsAppCampaignMessages;

export const sendSinglePlacementWhatsApp = async (payload) => {
  try {
    const response = await api.post(
      "/api/whatsapp/placement/send-single",
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendBulkPlacementWhatsApp = async (payload) => {
  try {
    const response = await api.post(
      "/api/whatsapp/placement/send-bulk",
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendPlacementFollowUp = async (campaignId, payload) => {
  try {
    const response = await api.post(
      `/api/whatsapp/placement/campaigns/${campaignId}/send-template`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const sendPlacementFollowupTemplate = async ({
  campaignId,
  templateId,
  statusFilter = ["Sent", "Delivered", "Read"],
  campaignName,
  values = {},
  mediaUrl = "",
  mediaFilename = "",
  selectedMobiles = null,
  ...rest
}) => {
  try {
    const targetCampaignId = campaignId || rest.campaign_id;
    const payload = {
      campaign_id: targetCampaignId,
      template_id: templateId || rest.template_id,
      status_filter: statusFilter ||
        rest.status_filter || ["Sent", "Delivered", "Read"],
      campaign_name: campaignName || rest.campaign_name,
      values,
      media_url: mediaUrl || rest.media_url || undefined,
      media_filename: mediaFilename || rest.media_filename || undefined,
      selected_mobile_numbers: selectedMobiles?.length
        ? selectedMobiles
        : rest.selected_mobile_numbers?.length
          ? rest.selected_mobile_numbers
          : undefined,
    };

    const response = await api.post(
      `/api/whatsapp/placement/campaigns/${targetCampaignId}/send-template`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getEligiblePlacementCustomers = async (payload = {}) => {
  try {
    const response = await api.post(
      "/api/whatsapp/placement/eligible-customers",
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

//new reports api's
export const getPreSalesReportsCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getPreSalesReportsCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getPreSalesDetailsReportsCounts = async (payload) => {
  try {
    const response = await api.post(
      `/api/getPreSalesDetailsReportsCounts`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getNewReportsSummaryCounts = async (payload) => {
  try {
    const response = await api.post(
      `/api/getPreSalesReportsSummaryCounts`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAdmissionsReportsCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getAdmissionsReportsCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAdmissionsDetailsReportsCounts = async (payload) => {
  try {
    const response = await api.post(
      `/api/getAdmissionsDetailsReportsCounts`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCustomersReportsCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getCustomersReportsCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getCustomersDetailsReportsCounts = async (payload) => {
  try {
    const response = await api.post(
      `/api/getCustomersDetailsReportsCounts`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAccountsReportsCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getAccountsReportsCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getAccountsDetailsReports = async (payload) => {
  try {
    const response = await api.post(`/api/getAccountsDetailsReports`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerReportsCounts = async (payload) => {
  try {
    const response = await api.post(
      `/api/getTrainerPaymentsReportsCounts`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTrainerPaymentsDetailsReportsCounts = async (payload) => {
  try {
    const response = await api.post(
      `/api/getTrainerPaymentsDetailsReportsCounts`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getServerReportsCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getServerReportsCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getServerDetailsReportsCounts = async (payload) => {
  try {
    const response = await api.post(
      `/api/getServerDetailsReportsCounts`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTicketsReportsCounts = async (payload) => {
  try {
    const response = await api.post(`/api/getTicketsReportsCounts`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getTicketsDetailsReportsCounts = async (payload) => {
  try {
    const response = await api.post(
      `/api/getTicketsDetailsReportsCounts`,
      payload,
    );
    return response;
  } catch (error) {
    throw error;
  }
};

export const getNewDashboardData = async (payload) => {
  try {
    const response = await api.post(`/api/getNewDashboardData`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

export const getDashboardComparisonData = async (payload) => {
  try {
    const response = await api.post(`/api/getDashboardComparisonData`, payload);
    return response;
  } catch (error) {
    throw error;
  }
};

// ================= Online Test / Assessment APIs =================
export const getOnlineTestDashboardStats = async (params = {}) => {
  try {
    return await api.get(`/api/online-test/dashboard-stats`, { params });
  } catch (error) {
    throw error;
  }
};

export const saveTestPaper = async (payload) => {
  try {
    return await api.post(`/api/online-test/papers`, payload);
  } catch (error) {
    throw error;
  }
};

export const getTestPapers = async (params = {}) => {
  try {
    return await api.get(`/api/online-test/papers`, { params });
  } catch (error) {
    throw error;
  }
};

export const getTestPaperDetails = async (paperId) => {
  try {
    return await api.get(`/api/online-test/papers/${paperId}`);
  } catch (error) {
    throw error;
  }
};

export const updateTestPaperStatus = async (paperId, status) => {
  try {
    return await api.put(`/api/online-test/papers/${paperId}/status`, {
      status,
    });
  } catch (error) {
    throw error;
  }
};

export const deleteTestPaper = async (paperId) => {
  try {
    return await api.delete(`/api/online-test/papers/${paperId}`);
  } catch (error) {
    throw error;
  }
};

export const duplicateTestPaper = async (paperId, payload = {}) => {
  try {
    return await api.post(
      `/api/online-test/papers/${paperId}/duplicate`,
      payload,
    );
  } catch (error) {
    throw error;
  }
};

export const saveTestSection = async (payload) => {
  try {
    return await api.post(`/api/online-test/sections`, payload);
  } catch (error) {
    throw error;
  }
};

export const reorderTestSections = async (payload) => {
  try {
    return await api.put(`/api/online-test/sections/reorder`, payload);
  } catch (error) {
    throw error;
  }
};

export const deleteTestSection = async (sectionId) => {
  try {
    return await api.delete(`/api/online-test/sections/${sectionId}`);
  } catch (error) {
    throw error;
  }
};

export const saveTestQuestion = async (payload) => {
  try {
    return await api.post(`/api/online-test/questions`, payload);
  } catch (error) {
    throw error;
  }
};

export const reorderTestQuestions = async (payload) => {
  try {
    return await api.put(`/api/online-test/questions/reorder`, payload);
  } catch (error) {
    throw error;
  }
};

export const deleteTestQuestion = async (questionId) => {
  try {
    return await api.delete(`/api/online-test/questions/${questionId}`);
  } catch (error) {
    throw error;
  }
};

export const getAvailableTestsForUser = async (crmUserId) => {
  try {
    return await api.get(`/api/online-test/available-for-user`, {
      params: { crm_user_id: crmUserId },
    });
  } catch (error) {
    throw error;
  }
};

export const getTestAttemptsList = async (payload = {}) => {
  try {
    return await api.post(`/api/online-test/attempts/list`, payload);
  } catch (error) {
    throw error;
  }
};

export const exportTestAttemptsQA = async (payload = {}) => {
  try {
    return await api.post(`/api/online-test/attempts/export-qa`, payload);
  } catch (error) {
    throw error;
  }
};

export const getTestAttemptDetails = async (attemptId) => {
  try {
    return await api.get(`/api/online-test/attempts/${attemptId}`);
  } catch (error) {
    throw error;
  }
};

export const evaluateTestAttempt = async (attemptId, payload) => {
  try {
    return await api.post(
      `/api/online-test/attempts/${attemptId}/evaluate`,
      payload,
    );
  } catch (error) {
    throw error;
  }
};

export const grantExtraTestAttempt = async (payload) => {
  try {
    return await api.post(`/api/online-test/attempts/grant-extra`, payload);
  } catch (error) {
    throw error;
  }
};

// Public / Candidate endpoints (also used by CRM users taking tests)
const publicApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

export const getPublicAllBranches = async (payload) => {
  try {
    return await publicApi.get("/api/getAllBranches", { params: payload });
  } catch (error) {
    throw error;
  }
};

export const getPublicPaperByCode = async (testCode) => {
  try {
    return await publicApi.get(`/api/online-test/public/paper/${testCode}`);
  } catch (error) {
    throw error;
  }
};

export const startOnlineTestAttempt = async (payload) => {
  try {
    return await publicApi.post(`/api/online-test/attempts/start`, payload);
  } catch (error) {
    throw error;
  }
};

export const saveOnlineTestAnswer = async (payload) => {
  try {
    return await publicApi.post(
      `/api/online-test/attempts/save-answer`,
      payload,
    );
  } catch (error) {
    throw error;
  }
};

export const trackOnlineTestTabSwitch = async (attemptId) => {
  try {
    return await publicApi.post(`/api/online-test/attempts/track-tab-switch`, {
      attempt_id: attemptId,
    });
  } catch (error) {
    throw error;
  }
};

export const submitOnlineTestAttempt = async (payload) => {
  try {
    return await publicApi.post(`/api/online-test/attempts/submit`, payload);
  } catch (error) {
    throw error;
  }
};

// ================= Follow-ups Module APIs =================
export const getLeadAction = async () => {
  try {
    return await api.get(`/api/getLeadAction`);
  } catch (error) {
    throw error;
  }
};

export const getFollowupsDashboardData = async (payload) => {
  try {
    return await api.post(`/api/getFollowupsDashboardData`, payload);
  } catch (error) {
    throw error;
  }
};

export const getLeadFollowupDetails = async (payload) => {
  try {
    return await api.post(`/api/getLeadFollowupDetails`, payload);
  } catch (error) {
    throw error;
  }
};

export const quickUpdateFollowup = async (payload) => {
  try {
    return await api.put(`/api/quickUpdateFollowup`, payload);
  } catch (error) {
    throw error;
  }
};
