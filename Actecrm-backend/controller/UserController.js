const { request, response } = require("express");
const jwt = require("jsonwebtoken");
const userModel = require("../models/UserModel");
const socketService = require("../services/SocketService");

const getActorIdFromRequest = (req) => {
  if (req.user?.id) return req.user.id;
  const authHeader = req.headers?.authorization;
  const token = authHeader && authHeader.split(" ")[1];
  if (token && process.env.JWT_SECRET) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (decoded?.id) return decoded.id;
    } catch {
      // Ignore invalid optional token on unauthenticated endpoints
    }
  }
  return req.body?.updated_by || null;
};

const addUser = async (request, response) => {
  const {
    user_id,
    branch_id,
    user_name,
    phone,
    profile_image,
    password,
    users,
    roles,
    target_value,
    target_start,
    target_end,
  } = request.body;
  if (!user_id || !user_name || !password) {
    return response.status(500).send({
      message: "Missing required fields (user_id, user_name, password)",
    });
  }

  const formattedUsers = Array.isArray(users) ? users.filter(Boolean) : users ? [users] : [];
  const formattedRoles = Array.isArray(roles) ? roles.filter(Boolean) : roles ? [roles] : [];
  const actorId = getActorIdFromRequest(request);
  try {
    const result = await userModel.addUser(
      user_id,
      branch_id,
      user_name,
      phone,
      password,
      formattedUsers,
      formattedRoles,
      profile_image,
      target_value,
      target_start,
      target_end,
      actorId,
    );
    response.status(201).json({
      message: "User addedd successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while adding user",
      details: error.message,
    });
  }
};

const getUsers = async (request, response) => {
  const {
    keyword,
    include_profile_image = false,
    page,
    limit,
    region_id,
    branch_id,
    roles,
  } = request.body;

  try {
    const users = await userModel.getUsers(
      keyword,
      include_profile_image,
      page,
      limit,
      region_id,
      branch_id,
      roles,
    );

    response.status(200).json({
      message: "User fetched successfully",
      data: users,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching users",
      details: error.message,
    });
  }
};

const getUsersByRoleId = async (request, response) => {
  const { region_id, branch_id, roles } = request.body;

  try {
    const users = await userModel.getUsersByRoleId(region_id, branch_id, roles);

    response.status(200).json({
      message: "User fetched successfully",
      data: users,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching users",
      details: error.message,
    });
  }
};

const updateUser = async (request, response) => {
  const {
    id,
    user_id,
    view_user_id,
    branch_id,
    user_name,
    phone,
    profile_image,
    password,
    users,
    roles,
    target_start,
    target_end,
    target_value,
    is_active,
  } = request.body;
  const formattedUsers = Array.isArray(users) ? users.filter(Boolean) : users ? [users] : [];
  const formattedRoles = Array.isArray(roles) ? roles.filter(Boolean) : roles ? [roles] : [];
  const actorId = getActorIdFromRequest(request);
  try {
    const users = await userModel.updateUser(
      id,
      user_id,
      view_user_id,
      branch_id,
      user_name,
      phone,
      profile_image,
      password,
      formattedUsers,
      formattedRoles,
      target_start,
      target_end,
      target_value,
      is_active,
      actorId,
    );

    // Automatically logout all connected sessions when user is inactive
    if (Number(is_active) === 0) {
      socketService.emitForceLogout(user_id);
    }

    response.status(200).json({
      message: "User updated successfully",
      data: users,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while update users",
      details: error.message,
    });
  }
};

const setTarget = async (request, response) => {
  const { user_ids, target_start, target_end, target_value } = request.body;
  const actorId = getActorIdFromRequest(request);
  try {
    const result = await userModel.setTarget(
      user_ids,
      target_start,
      target_end,
      target_value,
      actorId,
    );
    response.status(200).json({
      message: "Target updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while updating target",
      details: error.message,
    });
  }
};

const getAllDownlines = async (request, response) => {
  const { user_id } = request.query;
  try {
    const result = await userModel.getAllDownlines(user_id);
    response.status(200).json({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const getAllUpline = async (request, response) => {
  const { user_id } = request.query;
  try {
    const result = await userModel.getAllUpline(user_id);
    response.status(200).json({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const checkUserExists = async (request, response) => {
  const { email } = request.query;
  try {
    const result = await userModel.checkUserExists(email);
    response.status(200).json({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const getHRUsers = async (request, response) => {
  const { name, user_id, role, branch_id, region_id } = request.body;
  try {
    const result = await userModel.getHRUsers(
      name,
      user_id,
      role,
      branch_id,
      region_id,
    );
    response.status(200).json({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const getMultiUsers = async (request, response) => {
  const { user_ids } = request.body;
  try {
    const result = await userModel.getMultiUsers(user_ids);
    response.status(200).json({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const assignBranchManager = async (request, response) => {
  const { branch_id, regional_manager_id, branch_manager_id } = request.body;
  try {
    const result = await userModel.assignBranchManager(
      branch_id,
      regional_manager_id,
      branch_manager_id,
    );
    response.status(200).json({
      message: "Data assigned successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while assigning data",
      details: error.message,
    });
  }
};

const updateBranchManager = async (request, response) => {
  const { branch_id, regional_manager_id, branch_manager_id } = request.body;
  try {
    const result = await userModel.updateBranchManager(
      branch_id,
      regional_manager_id,
      branch_manager_id,
    );
    response.status(200).json({
      message: "Data updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while updating data",
      details: error.message,
    });
  }
};

const getBranchManagers = async (request, response) => {
  const { branch_id } = request.query;
  try {
    const result = await userModel.getBranchManagers(branch_id);
    response.status(200).json({
      message: "Data fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching data",
      details: error.message,
    });
  }
};

const addRegion = async (request, response) => {
  const { region_name } = request.body;
  try {
    const result = await userModel.addRegion(region_name);
    response.status(200).json({
      message: "Data Inserted successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while inserting data",
      details: error.message,
    });
  }
};

const updateRegion = async (request, response) => {
  const { region_id, region_name } = request.body;
  try {
    const result = await userModel.updateRegion(region_id, region_name);
    response.status(200).json({
      message: "Data Updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while Updating data",
      details: error.message,
    });
  }
};

const addBranches = async (request, response) => {
  const { region_id, branch_name } = request.body;
  try {
    const result = await userModel.addBranches(region_id, branch_name);
    response.status(200).json({
      message: "Data Inserted successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while inserting data",
      details: error.message,
    });
  }
};

const updateBranches = async (request, response) => {
  const { branch_id, region_id, branch_name } = request.body;
  try {
    const result = await userModel.updateBranches(
      branch_id,
      region_id,
      branch_name,
    );
    response.status(200).json({
      message: "Data Updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while Updating data",
      details: error.message,
    });
  }
};

const getUserTrack = async (request, response) => {
  const { id, user_id } = request.query;
  try {
    const result = await userModel.getUserTrack({ id, user_id });
    response.status(200).json({
      message: "User track fetched successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while fetching user track",
      details: error.message,
    });
  }
};

const updateProfileImage = async (request, response) => {
  const actorId = getActorIdFromRequest(request);
  const targetId = request.user?.id || request.body?.id || null;
  const targetUserId =
    request.user?.user_id || actorId || request.body?.user_id || null;
  const { profile_image } = request.body || {};

  if (typeof profile_image !== "string" || !profile_image.trim()) {
    return response.status(400).json({
      message: "Please select a valid profile image",
    });
  }

  try {
    const result = await userModel.updateProfileImage(
      targetId,
      targetUserId,
      profile_image,
      actorId,
    );
    response.status(200).json({
      message: "Profile image updated successfully",
      data: result,
    });
  } catch (error) {
    response.status(500).json({
      message: "Error while updating profile image",
      details: error.message,
    });
  }
};

module.exports = {
  addUser,
  getUsers,
  getUsersByRoleId,
  updateUser,
  updateProfileImage,
  setTarget,
  getUserTrack,
  getAllDownlines,
  getAllUpline,
  checkUserExists,
  getHRUsers,
  getMultiUsers,
  assignBranchManager,
  updateBranchManager,
  getBranchManagers,
  addRegion,
  updateRegion,
  addBranches,
  updateBranches,
};
