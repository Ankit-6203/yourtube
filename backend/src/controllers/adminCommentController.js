const db = require("../config/db");
const logAdminAction = require("../utils/adminAuditLogger");

const getPagination = (req) => {
  const rawPage = req.query.page;
  const rawLimit = req.query.limit;

  if (
    (rawPage !== undefined &&
      (typeof rawPage !== "string" || !/^\d+$/.test(rawPage))) ||
    (rawLimit !== undefined &&
      (typeof rawLimit !== "string" || !/^\d+$/.test(rawLimit)))
  ) return null;

  const page = rawPage === undefined ? 1 : Number(rawPage);
  const requestedLimit = rawLimit === undefined ? 10 : Number(rawLimit);

  if (
    !Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
    !Number.isSafeInteger(requestedLimit) || requestedLimit < 1
  ) return null;

  const limit = Math.min(requestedLimit, 50);
  const offset = (page - 1) * limit;

  if (!Number.isSafeInteger(offset)) return null;

  return { page, limit, offset };
};

const getReportedComments = async (req, res) => {
  try {
    const pagination = getPagination(req);
    const search = req.query.search === undefined ? "" : req.query.search;
    const status = req.query.status === undefined ? "all" : req.query.status;

    if (
      !pagination ||
      typeof search !== "string" ||
      search.trim().length > 200 ||
      typeof status !== "string" ||
      !["all", "pending", "reviewed", "dismissed", "action_taken"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid search, status or pagination parameters."
      });
    }

    const searchValue = search.trim();
    const searchTerm = `%${searchValue}%`;

    const joins = `
      FROM comment_reports cr
      JOIN comments c ON c.id = cr.comment_id
      JOIN users reporter ON reporter.id = cr.reporter_id
      JOIN users author ON author.id = c.user_id
      LEFT JOIN videos v ON v.id = c.video_id
    `;

    const searchWhere = searchValue
      ? `WHERE (
          CAST(cr.id AS CHAR) LIKE ?
          OR CAST(cr.comment_id AS CHAR) LIKE ?
          OR reporter.username LIKE ?
          OR author.username LIKE ?
          OR v.title LIKE ?
          OR c.comment_text LIKE ?
          OR cr.reason LIKE ?
          OR cr.details LIKE ?
        )`
      : "";

    const searchParams = searchValue
      ? Array(8).fill(searchTerm)
      : [];

    const statusWhere = status === "all"
      ? ""
      : (searchWhere ? " AND cr.status = ?" : "WHERE cr.status = ?");

    const statusParams = status === "all" ? [] : [status];
    const where = searchWhere + statusWhere;
    const params = [...searchParams, ...statusParams];

    const [countRows] = await db.query(
      `SELECT COUNT(*) AS total ${joins} ${where}`,
      params
    );

    // Status counts use the search filter, but not the selected status filter.
    const [statusRows] = await db.query(
      `SELECT cr.status, COUNT(*) AS total
       ${joins}
       ${searchWhere}
       GROUP BY cr.status`,
      searchParams
    );

    const counts = {
      total: 0,
      pending: 0,
      reviewed: 0,
      dismissed: 0,
      actionTaken: 0
    };

    for (const row of statusRows) {
      const value = Number(row.total) || 0;
      counts.total += value;

      if (row.status === "pending") counts.pending = value;
      if (row.status === "reviewed") counts.reviewed = value;
      if (row.status === "dismissed") counts.dismissed = value;
      if (row.status === "action_taken") counts.actionTaken = value;
    }

    const total = Number(countRows[0]?.total) || 0;
    const totalPages = Math.ceil(total / pagination.limit);

    const [reports] = await db.query(
      `SELECT
        cr.id AS report_id,
        cr.comment_id,
        cr.reporter_id,
        reporter.username AS reporter_name,
        c.user_id AS comment_owner_id,
        author.username AS comment_owner,
        c.comment_text,
        c.video_id,
        v.title AS video_title,
        cr.reason,
        cr.details,
        cr.status,
        cr.created_at
       ${joins}
       ${where}
       ORDER BY cr.created_at DESC, cr.id DESC
       LIMIT ? OFFSET ?`,
      [...params, pagination.limit, pagination.offset]
    );

    res.status(200).json({
      success: true,
      count: reports.length,
      total,
      page: pagination.page,
      limit: pagination.limit,
      totalPages,
      counts,
      reports
    });
  } catch (error) {
    console.error("Get reported comments error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch reported comments"
    });
  }
};

const updateReportStatus = async (req, res) => {
  let connection = null;
  let transactionStarted = false;

  try {
    const reportId = Number(req.params.reportId);
    const status = req.body?.status;

    const allowedStatuses = ["reviewed", "dismissed", "action_taken"];

    if (!Number.isSafeInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid report ID"
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid report status"
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [reports] = await connection.query(
      `SELECT id, comment_id, status
       FROM comment_reports
       WHERE id = ?
       FOR UPDATE`,
      [reportId]
    );

    if (reports.length === 0) {
      await connection.rollback();
      transactionStarted = false;

      return res.status(404).json({
        success: false,
        message: "Report not found"
      });
    }

    const commentId = reports[0].comment_id;
    const previousStatus = reports[0].status;

    // Only pending reports can be processed. The row lock prevents
    // two administrators from processing the same report concurrently.
    if (previousStatus !== "pending") {
      await connection.rollback();
      transactionStarted = false;

      return res.status(409).json({
        success: false,
        message: "This report has already been processed."
      });
    }

    let affectedCommentIds = [];

    if (status === "action_taken") {
      const [comments] = await connection.query(
        `WITH RECURSIVE comment_tree AS (
          SELECT id
          FROM comments
          WHERE id = ?

          UNION ALL

          SELECT c.id
          FROM comments c
          INNER JOIN comment_tree ct ON c.parent_id = ct.id
        )
        SELECT id FROM comment_tree`,
        [commentId]
      );

      affectedCommentIds = comments.map((comment) => comment.id);

      if (affectedCommentIds.length > 0) {
        const placeholders = affectedCommentIds.map(() => "?").join(",");

        await connection.query(
          `UPDATE comments
           SET is_deleted = 1
           WHERE id IN (${placeholders})`,
          affectedCommentIds
        );
      }
    }

    await connection.query(
      `UPDATE comment_reports
       SET status = ?
       WHERE id = ? AND status = 'pending'`,
      [status, reportId]
    );

    const auditActions = {
      reviewed: "REPORT_REVIEWED",
      dismissed: "REPORT_DISMISSED",
      action_taken: "COMMENT_ACTION_TAKEN"
    };

    await logAdminAction(connection, req, {
      action: auditActions[status],
      targetType: status === "action_taken" ? "comment" : "report",
      targetId: status === "action_taken" ? commentId : reportId,
      details: {
        report_id: reportId,
        comment_id: commentId,
        previous_status: previousStatus,
        new_status: status,
        hidden_comment_ids: affectedCommentIds
      }
    });

    await connection.commit();
    transactionStarted = false;

    return res.status(200).json({
      success: true,
      message: status === "action_taken"
        ? "Comment and its replies have been hidden successfully"
        : "Report status updated successfully"
    });
  } catch (error) {
    if (connection && transactionStarted) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Report transaction rollback error:", rollbackError);
      }
    }

    console.error("Update report status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update report status"
    });
  } finally {
    if (connection) connection.release();
  }
};

module.exports = {
  getReportedComments,
  updateReportStatus
};
