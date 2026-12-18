const ReportModel = require("./ReportsModel");
const PageAccessModel = require("./PageAccessModel");
const UserModel = require("./UserModel");

/**
 * Resolves dropdown users (Sale, RA, HR only) and scoped Post-Sales user IDs
 * matching Reports module visibility rules.
 */
const resolveScopedRoleUsers = async ({
  region_id = null,
  branch_id = null,
  downline_user_ids = [],
  has_all_regions_permission = false,
}) => {
  try {
    const roles = await PageAccessModel.getRoles();
    const saleRole = (roles || []).find(
      (r) => String(r.role_name || "").toLowerCase() === "sale",
    );
    const raRole = (roles || []).find(
      (r) => String(r.role_name || "").toLowerCase() === "ra",
    );
    const hrRole = (roles || []).find(
      (r) => String(r.role_name || "").toLowerCase() === "hr",
    );

    const allowedRoleIds = [
      saleRole?.role_id,
      raRole?.role_id,
      hrRole?.role_id,
    ].filter(Boolean);

    const postSalesRoleIds = [raRole?.role_id, hrRole?.role_id].filter(Boolean);

    if (allowedRoleIds.length === 0) {
      return { filterUsers: [], postSalesUserIds: downline_user_ids };
    }

    const roleUsers = await UserModel.getUsersByRoleId(
      region_id || null,
      branch_id || null,
      allowedRoleIds,
    );
    const safeRoleUsers = (Array.isArray(roleUsers) ? roleUsers : []).filter(
      (ru) => {
        const uid = String(ru?.user_id || "").toUpperCase();
        return uid.includes("CHN") || uid.includes("BNG") || uid.includes("HUB");
      },
    );
    const downlineSet = new Set((downline_user_ids || []).map(String));

    const matchingDownlines = safeRoleUsers.filter((ru) =>
      downlineSet.has(String(ru.user_id)),
    );

    // Filter dropdown strictly contains Sale, RA, and HR users
    const filterUsers = has_all_regions_permission
      ? safeRoleUsers
      : matchingDownlines;

    // Post-Sales default user scope (RA & HR users within scope)
    const psRoleIdSet = new Set(postSalesRoleIds.map(Number));
    const hasPostSalesRole = (user) =>
      Array.isArray(user.roles) &&
      user.roles.some((r) => psRoleIdSet.has(Number(r.role_id)));

    let postSalesUserIds = [];
    if (!has_all_regions_permission) {
      const psDownlines = matchingDownlines.filter(hasPostSalesRole);
      const psRegionUsers = safeRoleUsers.filter(hasPostSalesRole);
      postSalesUserIds = (
        psDownlines.length > 0
          ? psDownlines
          : psRegionUsers.length > 0
            ? psRegionUsers
            : matchingDownlines
      ).map((u) => u.user_id);

      if (postSalesUserIds.length === 0 && downline_user_ids.length > 0) {
        postSalesUserIds = downline_user_ids;
      }
    }

    const saleRoleId = saleRole?.role_id ? Number(saleRole.role_id) : null;

    return {
      filterUsers: filterUsers.map((u) => ({
        id: u.user_id,
        user_id: u.user_id,
        view_user_id: u.view_user_id,
        user_name: u.user_name,
        branch_name: u.branch_name || "-",
        region_name: u.region_name || "-",
        is_sale:
          saleRoleId !== null &&
          Array.isArray(u.roles) &&
          u.roles.some((r) => Number(r.role_id) === saleRoleId),
        roles: u.roles,
      })),
      postSalesUserIds,
    };
  } catch {
    return {
      filterUsers: [],
      postSalesUserIds: has_all_regions_permission ? [] : downline_user_ids,
    };
  }
};

const NewDashboardModel = {
  /**
   * Aggregated single-endpoint payload for Analytics Dashboard.
   * Delegates to existing ReportModel methods in parallel so business logic
   * and returned figures remain 100% identical without redundant HTTP round-trips.
   */
  getNewDashboardData: async ({
    start_date,
    end_date,
    region_id = null,
    branch_id = null,
    user_ids = [],
    downline_user_ids = [],
    has_all_regions_permission = false,
    permissions = {},
  }) => {
    const explicitSelectedUsers = Array.isArray(user_ids)
      ? user_ids.filter(Boolean)
      : [];

    const fallbackDownlines = Array.isArray(downline_user_ids)
      ? downline_user_ids.filter(Boolean)
      : [];

    const scopedUserIds =
      explicitSelectedUsers.length > 0
        ? explicitSelectedUsers
        : has_all_regions_permission
          ? []
          : fallbackDownlines;

    const canPreSales = permissions.preSales !== false;
    const canAdmissions = permissions.admissions !== false;
    const canAccounts = permissions.accounts !== false;
    const canPostSales = permissions.postSales !== false;
    const canTrainerPay = permissions.trainerPay !== false;
    const canServer = permissions.server !== false;
    const canTickets = permissions.tickets !== false;

    const { filterUsers, postSalesUserIds } = await resolveScopedRoleUsers({
      region_id,
      branch_id,
      downline_user_ids: fallbackDownlines,
      has_all_regions_permission,
    });

    const resolvedPostSalesUserIds =
      explicitSelectedUsers.length > 0
        ? explicitSelectedUsers
        : has_all_regions_permission
          ? []
          : postSalesUserIds;

    const safeCall = (fn) => fn.catch(() => null);

    const [
      summaryRes,
      preSalesRes,
      preSalesTrendRes,
      admissionsRes,
      accountsRes,
      accountsTrendRes,
      postSalesRes,
      trainerPayRes,
      serverRes,
      ticketsRes,
    ] = await Promise.all([
      safeCall(
        ReportModel.getPreSalesReportsSummaryCounts(
          start_date,
          end_date,
          scopedUserIds,
        ),
      ),
      canPreSales
        ? safeCall(
            ReportModel.getPreSalesReportsCounts(
              start_date,
              end_date,
              scopedUserIds,
              branch_id || undefined,
              region_id || undefined,
            ),
          )
        : Promise.resolve(null),
      canPreSales
        ? safeCall(
            ReportModel.getPreSalesDetailsReportsCounts(
              start_date,
              end_date,
              scopedUserIds,
              branch_id || undefined,
              region_id || undefined,
              "day",
            ),
          )
        : Promise.resolve(null),
      canAdmissions
        ? safeCall(
            ReportModel.getAdmissionsReportsCounts(
              start_date,
              end_date,
              scopedUserIds,
              branch_id || undefined,
              region_id || undefined,
              undefined,
            ),
          )
        : Promise.resolve(null),
      canAccounts
        ? safeCall(
            ReportModel.getAccountsReportsCounts(
              scopedUserIds,
              start_date,
              end_date,
              region_id || undefined,
              branch_id || undefined,
              "yes",
            ),
          )
        : Promise.resolve(null),
      canAccounts
        ? safeCall(
            ReportModel.getAccountsDetailsReports(
              scopedUserIds,
              start_date,
              end_date,
              region_id || undefined,
              branch_id || undefined,
              "yes",
              "day",
            ),
          )
        : Promise.resolve(null),
      canPostSales
        ? safeCall(
            ReportModel.getCustomersReportsCounts(
              start_date,
              end_date,
              resolvedPostSalesUserIds,
              "Updated",
              region_id || undefined,
              branch_id || undefined,
            ),
          )
        : Promise.resolve(null),
      canTrainerPay
        ? safeCall(
            ReportModel.getTrainerPaymentsReportsCounts(
              start_date,
              end_date,
              region_id || undefined,
              branch_id || undefined,
            ),
          )
        : Promise.resolve(null),
      canServer
        ? safeCall(
            ReportModel.getServerReportsCounts(
              start_date,
              end_date,
              region_id || undefined,
              branch_id || undefined,
            ),
          )
        : Promise.resolve(null),
      canTickets
        ? safeCall(
            ReportModel.getTicketsReportsCounts(
              start_date,
              end_date,
              undefined,
            ),
          )
        : Promise.resolve(null),
    ]);

    return {
      filterUsers,
      summary: summaryRes?.bucket_counts || null,
      preSales: preSalesRes || null,
      preSalesTrend: preSalesTrendRes?.date_wise_reports || [],
      admissions: admissionsRes || null,
      accounts: accountsRes || null,
      accountsTrend: accountsTrendRes?.date_wise_reports || [],
      postSales: postSalesRes || null,
      trainerPay: trainerPayRes || null,
      server: serverRes?.server_reports_counts || null,
      tickets: ticketsRes || null,
    };
  },
};

module.exports = NewDashboardModel;
