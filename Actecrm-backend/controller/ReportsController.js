const { request, response } = require("express");
const ReportModel = require("../models/ReportsModel");

const reportScoreBoard = async (request, response) => {
  const { user_ids, start_date, end_date, boundaryDay, type } = request.body;
  try {
    const result = await ReportModel.reportScoreBoard(
      user_ids,
      start_date,
      end_date,
      boundaryDay,
      type,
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

const reportUserWiseScoreBoard = async (request, response) => {
  const { user_ids, start_date, end_date, boundaryDay, type } = request.body;
  try {
    const result = await ReportModel.reportUserWiseScoreBoard(
      user_ids,
      start_date,
      end_date,
      boundaryDay,
      type,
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

const reportUserWiseLead = async (request, response) => {
  const { user_ids, start_date, end_date } = request.body;
  try {
    const result = await ReportModel.reportUserWiseLead(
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

const reportBranchWiseScoreBoard = async (request, response) => {
  const { region_id, branch_id, start_date, end_date, boundaryDay, type } =
    request.body;
  try {
    const result = await ReportModel.reportBranchWiseScoreBoard(
      region_id,
      branch_id,
      start_date,
      end_date,
      boundaryDay,
      type,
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

const reportBranchWiseLeads = async (request, response) => {
  const { region_id, branch_id, start_date, end_date, boundaryDay, type } =
    request.body;
  try {
    const result = await ReportModel.reportBranchWiseLeads(
      region_id,
      branch_id,
      start_date,
      end_date,
      boundaryDay,
      type,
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

const reportHRDashBoard = async (request, response) => {
  const { user_ids, start_date, end_date } = request.body;
  try {
    const result = await ReportModel.reportHRDashBoard(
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

const reportRADashBoard = async (request, response) => {
  const { user_ids, start_date, end_date } = request.body;
  try {
    const result = await ReportModel.reportRADashBoard(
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

const monthWiseCollection = async (request, response) => {
  const { user_ids, start_date, end_date, branch_id } = request.body;
  try {
    const result = await ReportModel.monthWiseCollection(
      user_ids,
      start_date,
      end_date,
      branch_id,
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

const reportUserWiseQuality = async (request, response) => {
  const { user_ids, start_date, end_date } = request.body;
  try {
    const result = await ReportModel.reportUserWiseQuality(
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

const reportPostSale = async (request, response) => {
  const { user_ids, start_date, end_date, boundaryDay, type } = request.body;
  try {
    const result = await ReportModel.reportPostSale(
      user_ids,
      start_date,
      end_date,
      boundaryDay,
      type,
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

const getTopPerformingReport = async (request, response) => {
  const { user_ids, region_id, branch_id, start_date, end_date } = request.body;
  try {
    const result = await ReportModel.getTopPerformingReport(
      user_ids,
      region_id,
      branch_id,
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

const getRegionWiseFinance = async (request, response) => {
  const { start_date, end_date, type } = request.body;
  try {
    const result = await ReportModel.getRegionWiseFinance(
      start_date,
      end_date,
      type,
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

const getTransactionWiseReport = async (request, response) => {
  const { start_date, end_date } = request.body;
  try {
    const result = await ReportModel.getTransactionWiseReport(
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

const getPreSalesReportsCounts = async (request, response) => {
  const { start_date, end_date, user_ids, branch, region } = request.body;
  try {
    const leads = await ReportModel.getPreSalesReportsCounts(
      start_date,
      end_date,
      user_ids,
      branch,
      region,
    );
    return response.status(200).send({
      message: "Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};
const getPreSalesDetailsReportsCounts = async (request, response) => {
  const {
    start_date,
    end_date,
    user_ids,
    branch,
    region,
    date_type = "day",
  } = request.body;
  try {
    const leads = await ReportModel.getPreSalesDetailsReportsCounts(
      start_date,
      end_date,
      user_ids,
      branch,
      region,
      date_type,
    );
    return response.status(200).send({
      message: "PreSales date wise Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};

const getAdmissionsReportsCounts = async (request, response) => {
  const { start_date, end_date, user_ids, branch, region, mode_of_class } =
    request.body;
  try {
    const leads = await ReportModel.getAdmissionsReportsCounts(
      start_date,
      end_date,
      user_ids,
      branch,
      region,
      mode_of_class,
    );
    return response.status(200).send({
      message: "Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};
const getAdmissionsDetailsReportsCounts = async (request, response) => {
  const {
    start_date,
    end_date,
    user_ids,
    branch,
    region,
    mode_of_class,
    date_type,
  } = request.body;

  try {
    const result = await ReportModel.getAdmissionsDetailsReportsCounts(
      start_date,
      end_date,
      user_ids,
      branch,
      region,
      mode_of_class,
      date_type,
    );

    return response.status(200).send({
      message: "Admissions date wise reports fetched successfully",
      data: result,
    });
  } catch (error) {
    return response.status(500).send({
      message: "Error while fetching admissions date wise reports",
      details: error.message,
    });
  }
};

const getCustomersReportsCounts = async (request, response) => {
  const { from_date, to_date, user_ids, date_type, region_id, branch_id } =
    request.body;
  try {
    const leads = await ReportModel.getCustomersReportsCounts(
      from_date,
      to_date,
      user_ids,
      date_type,
      region_id,
      branch_id,
    );
    return response.status(200).send({
      message: "Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};

const getCustomersDetailsReportsCounts = async (request, response) => {
  const {
    from_date,
    to_date,
    user_ids,
    date_type = "day",
    region_id,
    branch_id,
    filter_date_type = null,
  } = request.body;
  try {
    const result = await ReportModel.getCustomersDetailsReportsCounts(
      from_date,
      to_date,
      user_ids,
      date_type,
      region_id,
      branch_id,
      filter_date_type,
    );
    return response.status(200).send({
      message: "Customers details reports counts fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching customers details reports counts",
      details: error.message,
    });
  }
};

const getAccountsReportsCounts = async (request, response) => {
  const {
    user_ids,
    start_date,
    end_date,
    region_id,
    branch_id,
    convenience_fees_type,
  } = request.body;
  try {
    const leads = await ReportModel.getAccountsReportsCounts(
      user_ids,
      start_date,
      end_date,
      region_id,
      branch_id,
      convenience_fees_type,
    );
    return response.status(200).send({
      message: "Accounts Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};
const getAccountsDetailsReports = async (request, response) => {
  const {
    user_ids,
    start_date,
    end_date,
    region_id,
    branch_id,
    convenience_fees_type,
    date_type,
  } = request.body;

  try {
    const leads = await ReportModel.getAccountsDetailsReports(
      user_ids,
      start_date,
      end_date,
      region_id,
      branch_id,
      convenience_fees_type,
      date_type,
    );

    return response.status(200).send({
      message: "Accounts Reports date wise counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    return response.status(500).send({
      message: "Error while fetching date wise reports counts",
      details: error.message,
    });
  }
};
const getTrainerPaymentsReportsCounts = async (request, response) => {
  const { start_date, end_date, region_id, branch_id } = request.body;
  try {
    const leads = await ReportModel.getTrainerPaymentsReportsCounts(
      start_date,
      end_date,
      region_id,
      branch_id,
    );
    return response.status(200).send({
      message: "Trainer Payments Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};

const getTrainerPaymentsDetailsReportsCounts = async (request, response) => {
  try {
    const {
      start_date,
      end_date,
      region_id,
      branch_id,
      date_type = "day",
    } = request.body;

    const result = await ReportModel.getTrainerPaymentsDetailsReportsCounts(
      start_date,
      end_date,
      region_id,
      branch_id,
      date_type,
    );

    return response.status(200).json({
      success: true,
      message: "Trainer payment details reports fetched successfully",
      data: result,
    });
  } catch (error) {
    return response.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const getServerReportsCounts = async (request, response) => {
  const { start_date, end_date, region_id, branch_id } = request.body;
  try {
    const leads = await ReportModel.getServerReportsCounts(
      start_date,
      end_date,
      region_id,
      branch_id,
    );
    return response.status(200).send({
      message: "Server Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};
const getServerDetailsReportsCounts = async (request, response) => {
  const { start_date, end_date, region_id, branch_id, date_type } =
    request.body;
  try {
    const leads = await ReportModel.getServerDetailsReportsCounts(
      start_date,
      end_date,
      region_id,
      branch_id,
      date_type,
    );
    return response.status(200).send({
      message: "Server Details Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};
const getTicketsReportsCounts = async (request, response) => {
  const { start_date, end_date, user_id } = request.body;
  try {
    const leads = await ReportModel.getTicketsReportsCounts(
      start_date,
      end_date,
      user_id,
    );
    return response.status(200).send({
      message: "Tickets Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};
const getTicketsDetailsReportsCounts = async (request, response) => {
  try {
    const { start_date, end_date, user_id, date_type = "day" } = request.body;

    const result = await ReportModel.getTicketsDetailsReportsCounts(
      start_date,
      end_date,
      user_id,
      date_type,
    );

    return response.status(200).json({
      message: "Tickets Details Reports counts fetched successfully",
      data: result,
    });
  } catch (error) {
    return response.status(500).json({
      message: error.message,
    });
  }
};

const getPreSalesReportsSummaryCounts = async (request, response) => {
  const { start_date, end_date, user_ids } = request.body;
  try {
    const leads = await ReportModel.getPreSalesReportsSummaryCounts(
      start_date,
      end_date,
      user_ids,
    );
    return response.status(200).send({
      message: "Reports counts fetched successfully",
      data: leads,
    });
  } catch (error) {
    response.status(500).send({
      message: "Error while fetching reports counts",
      details: error.message,
    });
  }
};

const getUserwiseTransaction = async (request, response) => {
  const { start_date, end_date, user_ids } = request.body;
  try {
    const result = await ReportModel.getUserwiseTransaction(
      start_date,
      end_date,
      user_ids,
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

const getServerReport = async (request, response) => {
  const { start_date, end_date, type } = request.body;
  try {
    const result = await ReportModel.getServerReport(
      start_date,
      end_date,
      type,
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

const getTicketReport = async (request, response) => {
  const { user_ids, start_date, end_date } = request.body;
  try {
    const result = await ReportModel.getTicketReport(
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

const candidateFeesHistory = async (request, response) => {
  const { start_date, end_date, status, name, phone } = request.body;
  try {
    const result = await ReportModel.candidateFeesHistory(
      start_date,
      end_date,
      status,
      name,
      phone,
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

const regionReportDatewise = async (request, response) => {
  const { start_date, end_date, type } = request.body;
  try {
    const result = await ReportModel.regionReportDatewise(
      start_date,
      end_date,
      type,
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

const getLeadSourceReport = async (request, response) => {
  const { start_date, end_date, user_ids } = request.body;
  try {
    const result = await ReportModel.getLeadSourceReport(
      start_date,
      end_date,
      user_ids,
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

const annualReport = async (request, response) => {
  const { start_date, end_date } = request.body;
  try {
    const result = await ReportModel.annualReport(start_date, end_date);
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

module.exports = {
  reportScoreBoard,
  reportUserWiseScoreBoard,
  reportUserWiseLead,
  reportBranchWiseScoreBoard,
  reportBranchWiseLeads,
  reportHRDashBoard,
  reportRADashBoard,
  monthWiseCollection,
  reportUserWiseQuality,
  reportPostSale,
  getTopPerformingReport,
  getRegionWiseFinance,
  getPreSalesReportsCounts,
  getPreSalesDetailsReportsCounts,
  getAdmissionsReportsCounts,
  getAdmissionsDetailsReportsCounts,
  getCustomersReportsCounts,
  getCustomersDetailsReportsCounts,
  getAccountsReportsCounts,
  getAccountsDetailsReports,
  getTrainerPaymentsReportsCounts,
  getTrainerPaymentsDetailsReportsCounts,
  getServerReportsCounts,
  getServerDetailsReportsCounts,
  getTicketsReportsCounts,
  getTicketsDetailsReportsCounts,
  getPreSalesReportsSummaryCounts,
  getTransactionWiseReport,
  getUserwiseTransaction,
  getServerReport,
  getTicketReport,
  candidateFeesHistory,
  regionReportDatewise,
  getLeadSourceReport,
  annualReport,
};
