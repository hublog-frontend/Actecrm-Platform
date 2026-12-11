const { request, response } = require("express");
const LeadModel = require("../models/LeadModel");
const SocketService = require("../services/SocketService");

const getLeadType = async (request, response) => {
  try {
    const result = await LeadModel.getLeadType();
    return response.status(200).send({
      message: "Lead type fetched successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching lead type",
      details: error.message,
    });
  }
};

const getStatus = async (request, response) => {
  try {
    const result = await LeadModel.getStatus();
    return response.status(200).send({
      message: "Status fetched successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching status",
      details: error.message,
    });
  }
};

const getLeadAction = async (request, response) => {
  try {
    const result = await LeadModel.getLeadAction();
    return response.status(200).send({
      message: "Lead action fetched successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching lead action",
      details: error.message,
    });
  }
};

const getResponseStatus = async (request, response) => {
  try {
    const result = await LeadModel.getResponseStatus();
    return response.status(200).send({
      message: "Response status fetched successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching response status",
      details: error.message,
    });
  }
};

const getBranches = async (request, response) => {
  const { region_id } = request.query;
  try {
    const result = await LeadModel.getBranches(region_id);
    return response.status(200).send({
      message: "Branches fetched successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching branches",
      details: error.message,
    });
  }
};

const getBatchTrack = async (request, response) => {
  try {
    const result = await LeadModel.getBatchTrack();
    return response.status(200).send({
      message: "Batch track fetched successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching batch track",
      details: error.message,
    });
  }
};

const insertLead = async (request, response) => {
  const {
    user_id,
    name,
    phone_code,
    phone,
    whatsapp_phone_code,
    whatsapp,
    email,
    country,
    state,
    district,
    primary_course_id,
    primary_fees,
    price_category,
    secondary_course_id,
    secondary_fees,
    lead_type_id,
    lead_status_id,
    next_follow_up_date,
    expected_join_date,
    branch_id,
    batch_track_id,
    comments,
    created_date,
    region_id,
    is_manager,
    is_reentry,
    lead_action_id,
    domain_origin,
    communication_status,
    contact_mode,
    interest_rate,
    assigned_manager_id,
    branch_manager_id,
    lead_sub_source,
    referral_name,
    preferred_mode,
    preferred_batch,
    counsel,
    next_follow_up_time,
    lead_score,
    is_today_followup,
    response_status,
    consigned_id,
    assigned_to,
    assigned_branch_id,
  } = request.body;
  try {
    const result = await LeadModel.insertLead(
      user_id,
      name,
      phone_code,
      phone,
      whatsapp_phone_code,
      whatsapp,
      email,
      country,
      state,
      district,
      primary_course_id,
      primary_fees,
      price_category,
      secondary_course_id,
      secondary_fees,
      lead_type_id,
      lead_status_id,
      next_follow_up_date,
      expected_join_date,
      branch_id,
      batch_track_id,
      comments,
      created_date,
      region_id,
      is_manager,
      is_reentry,
      lead_action_id,
      domain_origin,
      communication_status,
      contact_mode,
      interest_rate,
      assigned_manager_id,
      branch_manager_id,
      lead_sub_source,
      referral_name,
      preferred_mode,
      preferred_batch,
      counsel,
      next_follow_up_time,
      lead_score,
      is_today_followup,
      response_status,
      consigned_id,
      assigned_to,
      assigned_branch_id,
    );
    return response.status(201).send({
      message: "Lead added successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while adding lead",
      details: error.message,
    });
  }
};

const getLeads = async (request, response) => {
  const {
    name,
    email,
    phone,
    start_date,
    end_date,
    lead_status_id,
    user_ids,
    page,
    limit,
    course,
    lead_type,
  } = request.body;
  try {
    const leads = await LeadModel.getLeads(
      name,
      email,
      phone,
      start_date,
      end_date,
      lead_status_id,
      user_ids,
      page,
      limit,
      course,
      lead_type,
    );
    return response.status(200).send({
      message: "Leads fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching leads",
      details: error.message,
    });
  }
};

const getLeadFollowUps = async (request, response) => {
  const {
    user_ids,
    from_date,
    to_date,
    name,
    email,
    phone,
    page,
    limit,
    course,
    lead_action_id,
  } = request.body;
  try {
    const leads = await LeadModel.getLeadFollowUps(
      user_ids,
      from_date,
      to_date,
      name,
      email,
      phone,
      page,
      limit,
      course,
      lead_action_id,
    );
    return response.status(200).send({
      message: "Follow up fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching follow ups",
      details: error.message,
    });
  }
};

const updateFollowUp = async (request, response) => {
  const {
    lead_history_id,
    comments,
    lead_status_id,
    lead_id,
    updated_by,
    updated_date,
    interest_rate,
    is_today_followup,
    communication_status,
    contact_mode,
    next_follow_up_date,
    next_follow_up_time,
    response_status,
  } = request.body;
  try {
    const result = await LeadModel.updateFollowUp(
      lead_history_id,
      comments,
      lead_status_id,
      lead_id,
      updated_by,
      updated_date,
      interest_rate,
      is_today_followup,
      communication_status,
      contact_mode,
      next_follow_up_date,
      next_follow_up_time,
      response_status,
    );
    return response.status(200).send({
      message: "Updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while updating",
      details: error.message,
    });
  }
};

const updateLead = async (request, response) => {
  const {
    name,
    phone_code,
    phone,
    whatsapp_phone_code,
    whatsapp,
    email,
    country,
    state,
    district,
    primary_course_id,
    primary_fees,
    price_category,
    secondary_course_id,
    secondary_fees,
    lead_type_id,
    lead_status_id,
    next_follow_up_date,
    expected_join_date,
    branch_id,
    batch_track_id,
    comments,
    lead_id,
    region_id,
    is_previous_junk,
    lead_action_id,
    domain_origin,
    communication_status,
    contact_mode,
    assigned_manager_id,
    branch_manager_id,
    assigned_executive_id,
    lead_sub_source,
    referral_name,
    preferred_mode,
    preferred_batch,
    counsel,
    updated_date,
    next_follow_up_time,
    today_followup_date,
    updated_by,
    interest_rate,
    response_status,
  } = request.body;
  try {
    const result = await LeadModel.updateLead(
      name,
      phone_code,
      phone,
      whatsapp_phone_code,
      whatsapp,
      email,
      country,
      state,
      district,
      primary_course_id,
      primary_fees,
      price_category,
      secondary_course_id,
      secondary_fees,
      lead_type_id,
      lead_status_id,
      next_follow_up_date,
      expected_join_date,
      branch_id,
      batch_track_id,
      comments,
      lead_id,
      region_id,
      is_previous_junk,
      lead_action_id,
      domain_origin,
      communication_status,
      contact_mode,
      assigned_manager_id,
      branch_manager_id,
      assigned_executive_id,
      lead_sub_source,
      referral_name,
      preferred_mode,
      preferred_batch,
      counsel,
      updated_date,
      next_follow_up_time,
      today_followup_date,
      updated_by,
      interest_rate,
      response_status,
    );
    return response.status(200).send({
      message: "Updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while updating",
      details: error.message,
    });
  }
};

const getLeadCount = async (request, response) => {
  try {
    const result = await LeadModel.getLeadCount();
    return response.status(200).send({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const getRegion = async (request, response) => {
  try {
    const result = await LeadModel.getRegion();
    return response.status(200).send({
      message: "Region fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching region",
      details: error.message,
    });
  }
};

const getAreas = async (request, response) => {
  try {
    const result = await LeadModel.getAreas();
    return response.status(200).send({
      message: "Areas fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching areas",
      details: error.message,
    });
  }
};

const insertArea = async (request, response) => {
  const { area_name } = request.body;
  try {
    const result = await LeadModel.insertArea(area_name);
    return response.status(201).send({
      message: "Area inserted successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while inserting area",
      details: error.message,
    });
  }
};

const assignLead = async (request, response) => {
  const { leads } = request.body;
  try {
    const result = await LeadModel.assignLead(leads);
    return response.status(200).send({
      message: "Leads assigned successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while assigning lead",
      details: error.message,
    });
  }
};

const checkEmailMblExists = async (request, response) => {
  const { email, mobile } = request.query;
  try {
    const result = await LeadModel.checkEmailMblExists(email, mobile);
    return response.status(200).send({
      message: "Validation successfull",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while validating",
      details: error.message,
    });
  }
};

const getLeadCountByUser = async (request, response) => {
  const { user_ids, start_date, end_date, lead_type_id } = request.body;
  try {
    const result = await LeadModel.getLeadCountByUser(
      user_ids,
      start_date,
      end_date,
      lead_type_id,
    );
    return response.status(200).send({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const getFollowupCountByUser = async (request, response) => {
  const { user_ids, start_date, end_date } = request.body;
  try {
    const result = await LeadModel.getFollowupCountByUser(
      user_ids,
      start_date,
      end_date,
    );
    return response.status(200).send({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const websiteLead = async (request, response) => {
  let {
    name,
    phone,
    email,
    course,
    comments,
    location,
    training,
    domain_origin,
    corporate_training,
    enrollment_timeline,
  } = request.body;
  try {
    let is_google_add = 0;
    if (request.body.user_column_data) {
      const fields = request.body.user_column_data;

      fields.forEach((field) => {
        switch (field.column_id) {
          case "FULL_NAME":
            name = field.string_value;
            break;

          case "EMAIL":
            email = field.string_value;
            break;

          case "PHONE_NUMBER":
            phone = field.string_value;
            break;

          case "CITY":
            location = field.string_value;
            break;

          case "which_course_are_you_interested_in?":
            course = field.string_value;
            break;

          case "when_do_you_want_to_enroll?":
            enrollment_timeline = field.string_value;
            break;
        }
      });

      // Default Values for Google Ads Leads
      comments = "Google Ads Lead";
      training = "Online Training";
      domain_origin = "Google Ads";
      corporate_training = "";
      is_google_add = 1;
    }
    training = training || "Online Training";
    comments = comments || "";
    domain_origin = domain_origin || "acte.in";
    corporate_training = corporate_training || "";
    is_google_add = is_google_add || 0;
    const result = await LeadModel.websiteLead(
      name,
      phone,
      email,
      course,
      comments,
      location,
      training,
      domain_origin,
      corporate_training,
      enrollment_timeline,
      is_google_add,
    );

    // Fetch updated lead count and emit to sockets
    const updatedCount = await LeadModel.getWebsiteLeadCount();
    SocketService.emitLeadUpdate({ lead_count: updatedCount });

    return response.status(200).send({
      message: "Lead added successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while adding lead",
      details: error.message,
    });
  }
};

const websiteLeadForClassroom = async (request, response) => {
  let {
    name,
    phone,
    email,
    course,
    comments,
    location,
    training,
    domain_origin,
    corporate_training,
    enrollment_timeline,
  } = request.body;
  try {
    let is_google_add = 0;
    if (request.body.user_column_data) {
      const fields = request.body.user_column_data;

      fields.forEach((field) => {
        switch (field.column_id) {
          case "FULL_NAME":
            name = field.string_value;
            break;

          case "EMAIL":
            email = field.string_value;
            break;

          case "PHONE_NUMBER":
            phone = field.string_value;
            break;

          case "CITY":
            location = field.string_value;
            break;

          case "which_course_are_you_interested_in?":
            course = field.string_value;
            break;

          case "when_do_you_want_to_enroll?":
            enrollment_timeline = field.string_value;
            break;
        }
      });

      // Default Values for Google Ads Leads
      comments = "Google Ads Lead";
      training = "Classroom Training";
      domain_origin = "Google Ads";
      corporate_training = "";
      is_google_add = 1;
    }
    training = training || "Classroom Training";
    comments = comments || "";
    domain_origin = domain_origin || "acte.in";
    corporate_training = corporate_training || "";
    is_google_add = is_google_add || 0;
    const result = await LeadModel.websiteLeadForClassroom(
      name,
      phone,
      email,
      course,
      comments,
      location,
      training,
      domain_origin,
      corporate_training,
      enrollment_timeline,
      is_google_add,
    );

    // Fetch updated lead count and emit to sockets
    const updatedCount = await LeadModel.getWebsiteLeadCount();
    SocketService.emitLeadUpdate({ lead_count: updatedCount });

    return response.status(200).send({
      message: "Lead added successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while adding lead",
      details: error.message,
    });
  }
};

const getAllBranches = async (request, response) => {
  try {
    const result = await LeadModel.getAllBranches();
    return response.status(200).send({
      message: "Branches fetched successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching branches",
      details: error.message,
    });
  }
};

const downloadLeads = async (request, response) => {
  const {
    name,
    email,
    phone,
    start_date,
    end_date,
    lead_status_id,
    user_ids,
    course,
  } = request.body;
  try {
    const leads = await LeadModel.downloadLeads(
      name,
      email,
      phone,
      start_date,
      end_date,
      lead_status_id,
      user_ids,
      course,
    );
    return response.status(200).send({
      message: "Leads fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching leads",
      details: error.message,
    });
  }
};

const downloadLeadFollowUps = async (request, response) => {
  const { user_ids, from_date, to_date, name, email, phone, course } =
    request.body;
  try {
    const leads = await LeadModel.downloadLeadFollowUps(
      user_ids,
      from_date,
      to_date,
      name,
      email,
      phone,
      course,
    );
    return response.status(200).send({
      message: "Follow up fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching follow ups",
      details: error.message,
    });
  }
};

const globalFilter = async (request, response) => {
  const { filter } = request.query;
  try {
    const result = await LeadModel.globalFilter(filter);
    return response.status(200).send({
      message: "Data fetched successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const updateQuality = async (request, response) => {
  const { id, lead_id, comments, status, cna_date, updated_by, updated_date } =
    request.body;
  try {
    const result = await LeadModel.updateQuality(
      id,
      lead_id,
      comments,
      status,
      cna_date,
      updated_by,
      updated_date,
    );

    return response.status(200).send({
      message: "Data updated successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while updating data",
      details: error.message,
    });
  }
};

const qualityLeadFollowUps = async (request, response) => {
  const {
    user_ids,
    from_date,
    to_date,
    name,
    email,
    phone,
    page,
    limit,
    course,
  } = request.body;
  try {
    const leads = await LeadModel.qualityLeadFollowUps(
      user_ids,
      from_date,
      to_date,
      name,
      email,
      phone,
      page,
      limit,
      course,
    );
    return response.status(200).send({
      message: "Follow up fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching follow ups",
      details: error.message,
    });
  }
};

const updateQualityFollowup = async (request, response) => {
  const { lead_id, comments, status, cna_date, updated_by, updated_date } =
    request.body;
  try {
    const result = await LeadModel.updateQualityFollowup(
      lead_id,
      comments,
      status,
      cna_date,
      updated_by,
      updated_date,
    );

    return response.status(200).send({
      message: "Data updated successfully",
      result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while updating data",
      details: error.message,
    });
  }
};

const getWebsiteLead = async (request, response) => {
  const {
    search_filter,
    start_date,
    end_date,
    region_type,
    page,
    limit,
    bucket,
  } = request.body;
  try {
    const result = await LeadModel.getWebsiteLead(
      search_filter,
      start_date,
      end_date,
      region_type,
      page,
      limit,
      bucket,
    );
    return response.status(200).send({
      message: "Website leads fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching website leads",
      details: error.message,
    });
  }
};

const updateJunkValue = async (request, response) => {
  const { lead_ids, is_junk, reason, junk_by } = request.body;
  try {
    const result = await LeadModel.updateJunkValue(
      lead_ids,
      is_junk,
      reason,
      junk_by,
    );
    // Emit real-time update
    const updatedCount = await LeadModel.getWebsiteLeadCount();
    SocketService.emitLeadUpdate({ lead_count: updatedCount });

    return response.status(200).send({
      message: "Junk status updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while updating junk status",
      details: error.message,
    });
  }
};

const moveToTrash = async (request, response) => {
  const { lead_ids } = request.body;
  try {
    const result = await LeadModel.moveToTrash(lead_ids);
    // Emit real-time update
    const updatedCount = await LeadModel.getWebsiteLeadCount();
    SocketService.emitLeadUpdate({ lead_count: updatedCount });

    return response.status(200).send({
      message: "Lead has been deleted",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while deleting lead",
      details: error.message,
    });
  }
};

const assignLiveLead = async (request, response) => {
  const {
    user_id,
    lead_id,
    is_assigned,
    assigned_at,
    last_activity_at,
    is_converted = false,
  } = request.body;
  try {
    const result = await LeadModel.assignLiveLead(
      user_id,
      lead_id,
      is_assigned,
      assigned_at,
      last_activity_at,
      is_converted,
    );
    // Emit real-time update
    const updatedCount = await LeadModel.getWebsiteLeadCount();
    SocketService.emitLeadUpdate({ lead_count: updatedCount });

    return response.status(200).send({
      message: "Lead assigned successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while assigning lead",
      details: error.message,
    });
  }
};

const updateLeadActivity = async (req, res) => {
  try {
    const { user_id, lead_id, last_activity_at } = req.body;

    if (!user_id || !lead_id || !last_activity_at) {
      return res.status(400).json({
        success: false,
        message: "user_id, lead_id and last_activity_at are required",
      });
    }

    const result = await LeadModel.updateLeadActivity(
      user_id,
      lead_id,
      last_activity_at,
    );

    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

const getJunkLeads = async (request, response) => {
  const { name, phone, email, course, start_date, end_date, page, limit } =
    request.body;
  try {
    const result = await LeadModel.getJunkLeads(
      name,
      phone,
      email,
      course,
      start_date,
      end_date,
      page,
      limit,
    );
    return response.status(200).send({
      message: "Junk leads fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching junk leads",
      details: error.message,
    });
  }
};

const manualAssign = async (request, response) => {
  const {
    user_id,
    assigned_by,
    lead_ids,
    is_assigned,
    assigned_date,
    is_reassigned,
  } = request.body;
  try {
    const result = await LeadModel.manualAssign(
      user_id,
      assigned_by,
      lead_ids,
      is_assigned,
      assigned_date,
      is_reassigned,
    );
    // Emit real-time update
    const updatedCount = await LeadModel.getWebsiteLeadCount();
    SocketService.emitLeadUpdate({ lead_count: updatedCount });

    return response.status(200).send({
      message: "Lead assigned successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while assigning lead",
      details: error.message,
    });
  }
};

const updateLeadStatus = async (request, response) => {
  const { lead_id } = request.body;
  try {
    const result = await LeadModel.updateLeadStatus(lead_id);
    return response.status(200).send({
      message: "Lead updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while updating lead",
      details: error.message,
    });
  }
};

const getAssignedLeads = async (request, response) => {
  const { user_ids, page, limit, bucket, start_date, end_date, search_filter } =
    request.body;
  try {
    const result = await LeadModel.getAssignedLeads(
      user_ids,
      page,
      limit,
      bucket,
      start_date,
      end_date,
      search_filter,
    );
    return response.status(200).send({
      message: "Assigned leads fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching assigned leads",
      details: error.message,
    });
  }
};

const leadReEntry = async (request, response) => {
  const {
    lead_ids,
    assign_date,
    next_follow_up_date,
    assigned_to,
    updated_by,
    next_followup_time,
    today_followup_date,
    is_branch_changed,
    assigned_manager,
    branch_manager_id,
    assigned_branch_id,
  } = request.body;
  try {
    const result = await LeadModel.leadReEntry(
      lead_ids,
      assign_date,
      next_follow_up_date,
      assigned_to,
      updated_by,
      next_followup_time,
      today_followup_date,
      is_branch_changed,
      assigned_manager,
      branch_manager_id,
      assigned_branch_id,
    );
    return response.status(200).send({
      message: "Lead updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while updating lead",
      details: error.message,
    });
  }
};

const getLeadsV1 = async (request, response) => {
  const {
    search_filter,
    start_date,
    end_date,
    lead_status_id,
    user_ids,
    page,
    limit,
    lead_type,
    bucket,
    lead_action,
    sub_source_id,
    domain,
    region,
    preferred_mode,
    branch,
  } = request.body;
  try {
    const leads = await LeadModel.getLeadsV1(
      search_filter,
      start_date,
      end_date,
      lead_status_id,
      user_ids,
      page,
      limit,
      lead_type,
      bucket,
      lead_action,
      sub_source_id,
      domain,
      region,
      preferred_mode,
      branch,
    );
    return response.status(200).send({
      message: "Leads fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching leads",
      details: error.message,
    });
  }
};

const getLeadsOnly = async (request, response) => {
  const {
    start_date,
    end_date,
    search_filter,
    user_ids,
    course_ids,
    page,
    limit,
    region,
    branch,
  } = request.body;
  try {
    const leads = await LeadModel.getLeadsOnly(
      start_date,
      end_date,
      search_filter,
      user_ids,
      course_ids,
      page,
      limit,
      region,
      branch,
    );
    return response.status(200).send({
      message: "Leads fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching leads",
      details: error.message,
    });
  }
};

const getCommunicationStatus = async (request, response) => {
  try {
    const result = await LeadModel.getCommunicationStatus();
    return response.status(200).send({
      message: "Communication status fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching communication status",
      details: error.message,
    });
  }
};

const getContactMode = async (request, response) => {
  try {
    const result = await LeadModel.getContactMode();
    return response.status(200).send({
      message: "Contact mode fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching contact mode",
      details: error.message,
    });
  }
};

const getLeadSubCategory = async (request, response) => {
  const { category_id } = request.query;
  try {
    const result = await LeadModel.getLeadSubCategory(category_id);
    return response.status(200).send({
      message: "Lead sub-category fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching lead sub-category",
      details: error.message,
    });
  }
};

const getClassMode = async (request, response) => {
  try {
    const result = await LeadModel.getClassMode();
    return response.status(200).send({
      message: "Class mode fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching class mode",
      details: error.message,
    });
  }
};

const getLeadById = async (request, response) => {
  const { lead_id } = request.query;
  try {
    const result = await LeadModel.getLeadById(lead_id);
    return response.status(200).send({
      message: "Lead fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching lead",
      details: error.message,
    });
  }
};

const acknowledgeLead = async (request, response) => {
  const { lead_id, acknowledged_by, acknowledged_date, is_self_assigned } =
    request.body;
  try {
    const result = await LeadModel.acknowledgeLead(
      lead_id,
      acknowledged_by,
      acknowledged_date,
      is_self_assigned,
    );
    return response.status(200).send({
      message: "Lead acknowledged successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while acknowledging lead",
      details: error.message,
    });
  }
};

const dormantToInterested = async (request, response) => {
  const {
    lead_id,
    next_follow_up_date,
    updated_by,
    updated_date,
    lead_action_id,
    comments,
    communication_status,
    contact_mode,
    interest_rate,
    response_status,
  } = request.body;
  try {
    const result = await LeadModel.dormantToInterested(
      lead_id,
      next_follow_up_date,
      updated_by,
      updated_date,
      lead_action_id,
      comments,
      communication_status,
      contact_mode,
      interest_rate,
      response_status,
    );
    return response.status(200).send({
      message: "Lead converted from dormant to interested successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while converting lead from dormant to interested",
      details: error.message,
    });
  }
};

const leadSelfAssign = async (request, response) => {
  const {
    lead_id,
    updated_date,
    updated_by,
    assigned_to,
    next_follow_up_date,
    assigned_manager,
    branch_manager_id,
    assigned_branch_id,
  } = request.body;
  try {
    const result = await LeadModel.leadSelfAssign(
      lead_id,
      updated_date,
      updated_by,
      assigned_to,
      next_follow_up_date,
      assigned_manager,
      branch_manager_id,
      assigned_branch_id,
    );
    return response.status(200).send({
      message: "Lead updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while updating lead",
      details: error.message,
    });
  }
};

module.exports = {
  getLeadType,
  getStatus,
  getResponseStatus,
  getBranches,
  getBatchTrack,
  insertLead,
  getLeads,
  getLeadFollowUps,
  updateFollowUp,
  updateLead,
  getLeadCount,
  getRegion,
  getLeadAction,
  getAreas,
  insertArea,
  assignLead,
  checkEmailMblExists,
  getLeadCountByUser,
  getFollowupCountByUser,
  websiteLead,
  websiteLeadForClassroom,
  getAllBranches,
  downloadLeads,
  downloadLeadFollowUps,
  globalFilter,
  updateQuality,
  qualityLeadFollowUps,
  updateQualityFollowup,
  getWebsiteLead,
  updateJunkValue,
  moveToTrash,
  assignLiveLead,
  updateLeadActivity,
  getJunkLeads,
  manualAssign,
  getAssignedLeads,
  updateLeadStatus,
  leadReEntry,
  getLeadsV1,
  getLeadsOnly,
  getCommunicationStatus,
  getContactMode,
  getLeadSubCategory,
  getClassMode,
  getLeadById,
  acknowledgeLead,
  dormantToInterested,
  leadSelfAssign,
};
