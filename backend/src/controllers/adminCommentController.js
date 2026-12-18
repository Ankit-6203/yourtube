
const db = require("../config/db");
const logAdminAction = require("../utils/adminAuditLogger");

// Get all reported comments
const getReportedComments = async (req, res) => {
  try {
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
      FROM comment_reports cr
      JOIN comments c ON c.id = cr.comment_id
      JOIN users reporter ON reporter.id = cr.reporter_id
      JOIN users author ON author.id = c.user_id
      LEFT JOIN videos v ON v.id = c.video_id
      ORDER BY cr.created_at DESC`
    );

    res.status(200).json({
      success: true,
      count: reports.length,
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

// Update report status and take moderation action
const updateReportStatus = async (req, res) => {
  const connection = await db.getConnection();

  try {
    const reportId = Number(req.params.reportId);
    const { status } = req.body;

    const allowedStatuses = [
      "reviewed",
      "dismissed",
      "action_taken"
    ];

    if (!Number.isInteger(reportId) || reportId <= 0) {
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

    await connection.beginTransaction();

    // Lock the report while processing it
    const [reports] = await connection.query(
      `SELECT id, comment_id, status
       FROM comment_reports
       WHERE id = ?
       FOR UPDATE`,
      [reportId]
    );

    if (reports.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Report not found"
      });
    }

    const commentId = reports[0].comment_id;
    const previousStatus = reports[0].status;
    let affectedCommentIds = [];

    // Take action: soft-delete the comment and its replies
    if (status === "action_taken") {
      const [comments] = await connection.query(
        `WITH RECURSIVE comment_tree AS (
          SELECT id
          FROM comments
          WHERE id = ?

          UNION ALL

          SELECT c.id
          FROM comments c
          INNER JOIN comment_tree ct
            ON c.parent_id = ct.id
        )
        SELECT id FROM comment_tree`,
        [commentId]
      );

      if (comments.length > 0) {
        const commentIds = comments.map((comment) => comment.id);
        affectedCommentIds = commentIds;
        const placeholders = commentIds.map(() => "?").join(",");

        await connection.query(
          `UPDATE comments
           SET is_deleted = 1
           WHERE id IN (${placeholders})`,
          commentIds
        );
      }
    }

    // Update report status
    await connection.query(
      `UPDATE comment_reports
       SET status = ?
       WHERE id = ?`,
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

    res.status(200).json({
      success: true,
      message:
        status === "action_taken"
          ? "Comment and its replies have been hidden successfully"
          : "Report status updated successfully"
    });

  } catch (error) {
    await connection.rollback();

    console.error("Update report status error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update report status"
    });
  } finally {
    connection.release();
  }
};

module.exports = {
  getReportedComments,
  updateReportStatus
};
