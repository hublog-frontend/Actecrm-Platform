const NewDashboardModel = require("../models/NewDashboardModel");

const getNewDashboardData = async (request, response) => {
  const {
    start_date,
    end_date,
    region_id,
    branch_id,
    user_ids,
    downline_user_ids,
    has_all_regions_permission,
    permissions,
  } = request.body || {};

  try {
    const result = await NewDashboardModel.getNewDashboardData({
      start_date,
      end_date,
      region_id,
      branch_id,
      user_ids,
      downline_user_ids,
      has_all_regions_permission,
      permissions,
    });

    return response.status(200).send({
      message: "New dashboard analytics fetched successfully",
      data: result,
    });
  } catch (error) {
    return response.status(500).send({
      message: "Error while fetching new dashboard analytics",
      details: error.message,
    });
  }
};

module.exports = {
  getNewDashboardData,
};
