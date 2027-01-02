const DirectLeadsModel = require("../models/DirectLeadsModel");

const insertDirectLead = async (request, response) => {
  const {
    name,
    email,
    phone,
    course,
    with_ai,
    mode_of_class,
    branch_id,
    preferred_branch_id,
    preferred_branch,
    preferred_batch,
    region_id,
    how_do_you_know_acte,
    batch_type,
    batch_timing,
    enquiry_type,
    prupose_of_doing_course,
    purpose_of_doing_course,
  } = request.body || {};

  try {
    const result = await DirectLeadsModel.insertDirectLead({
      name,
      email,
      phone,
      course,
      with_ai,
      mode_of_class,
      branch_id,
      preferred_branch_id:
        preferred_branch_id ?? preferred_branch ?? preferred_batch ?? null,
      region_id,
      how_do_you_know_acte,
      batch_type,
      batch_timing,
      enquiry_type,
      prupose_of_doing_course:
        prupose_of_doing_course ?? purpose_of_doing_course ?? null,
    });
    return response.status(201).send({
      message: "Direct lead inserted successfully",
      data: result,
    });
  } catch (error) {
    return response.status(error.statusCode || 500).send({
      message: error.statusCode
        ? error.message
        : "Error while inserting direct lead",
      details: error.message,
    });
  }
};

const getDirectLeads = async (request, response) => {
  const {
    start_date,
    end_date,
    from_date,
    to_date,
    region_id,
    region,
    branch_id,
    branch,
    mode_of_class,
    batch_type,
    search,
    search_filter,
    page,
    limit,
  } = request.body || {};

  try {
    const result = await DirectLeadsModel.getDirectLeads({
      start_date: start_date || from_date || null,
      end_date: end_date || to_date || null,
      region_id: region_id || region || null,
      branch_id: branch_id || branch || null,
      mode_of_class,
      batch_type,
      search: search ?? search_filter ?? "",
      page,
      limit,
    });
    return response.status(200).send({
      message: "Direct leads fetched successfully",
      data: result,
    });
  } catch (error) {
    return response.status(500).send({
      message: "Error while fetching direct leads",
      details: error.message,
    });
  }
};

const assignDirectLead = async (request, response) => {
  const {
    user_id,
    lead_id,
    is_assigned,
    assigned_at,
    last_activity_at,
    is_converted = false,
  } = request.body || {};

  try {
    const result = await DirectLeadsModel.assignDirectLead({
      user_id,
      lead_id,
      is_assigned,
      assigned_at,
      last_activity_at,
      is_converted,
    });
    return response.status(200).send({
      message: "Direct lead updated successfully",
      data: result,
    });
  } catch (error) {
    return response.status(error.statusCode || 500).send({
      message: error.statusCode
        ? error.message
        : "Error while assigning direct lead",
      details: error.message,
    });
  }
};

const updateDirectLeadActivity = async (request, response) => {
  const { user_id, lead_id, last_activity_at } = request.body || {};

  try {
    const result = await DirectLeadsModel.updateDirectLeadActivity({
      user_id,
      lead_id,
      last_activity_at,
    });
    return response.status(200).send(result);
  } catch (error) {
    return response.status(error.statusCode || 500).send({
      message: error.statusCode
        ? error.message
        : "Failed to update direct lead activity",
      details: error.message,
    });
  }
};

const updateDirectLeadCounselling = async (request, response) => {
  const { id, counselling_comments, user_id } = request.body || {};
  if (!id) {
    return response.status(400).send({
      message: "Direct lead id is required",
    });
  }

  try {
    const result = await DirectLeadsModel.updateDirectLeadCounselling({
      id,
      counselling_comments,
      user_id,
    });
    return response.status(200).send({
      message: "Counselling comment updated successfully",
      data: result,
    });
  } catch (error) {
    return response.status(error.statusCode || 500).send({
      message: error.statusCode
        ? error.message
        : "Error while updating counselling comment",
      details: error.message,
    });
  }
};

module.exports = {
  insertDirectLead,
  getDirectLeads,
  assignDirectLead,
  updateDirectLeadActivity,
  updateDirectLeadCounselling,
};
