const FollowupModel = require("../models/FollowupModel");

const getFollowupsDashboardData = async (request, response) => {
  try {
    const result = await FollowupModel.getFollowupsDashboardData(
      request.body || {},
    );
    return response.status(200).send({
      message: "Follow-ups fetched successfully",
      data: result,
    });
  } catch (error) {
    return response.status(500).send({
      message: "Error while fetching follow-ups",
      details: error.message,
    });
  }
};

const getLeadFollowupDetails = async (request, response) => {
  const { lead_id } = request.body || {};
  if (!lead_id) {
    return response.status(400).send({
      message: "lead_id is required",
    });
  }
  try {
    const result = await FollowupModel.getLeadFollowupDetails(lead_id);
    return response.status(200).send({
      message: "Follow-up details fetched successfully",
      data: result,
    });
  } catch (error) {
    return response.status(500).send({
      message: "Error while fetching follow-up details",
      details: error.message,
    });
  }
};

const quickUpdateFollowup = async (request, response) => {
  const { lead_id } = request.body || {};
  if (!lead_id) {
    return response.status(400).send({
      message: "lead_id is required",
    });
  }
  try {
    const result = await FollowupModel.quickUpdateFollowup(request.body || {});
    return response.status(200).send({
      message: "Follow-up updated successfully",
      data: result,
    });
  } catch (error) {
    return response.status(500).send({
      message: "Error while updating follow-up",
      details: error.message,
    });
  }
};

module.exports = {
  getFollowupsDashboardData,
  getLeadFollowupDetails,
  quickUpdateFollowup,
};
