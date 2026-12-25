const db = require("../config/db");

let isRunning = false;
let recoveryInterval = null;

const runDownloadRecovery = async () => {
  if (isRunning) return;

  isRunning = true;
  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Recover only stale requests left by an interrupted backend session.
    const [staleDownloads] = await connection.execute(
      `SELECT id, user_id, DATE(created_at) AS quota_date
       FROM downloads
       WHERE status = 'requested'
         AND created_at < DATE_SUB(NOW(), INTERVAL 1 HOUR)
       ORDER BY id ASC
       FOR UPDATE`
    );

    let recovered = 0;

    for (const download of staleDownloads) {
      const [result] = await connection.execute(
        `UPDATE downloads
         SET status = 'failed'
         WHERE id = ?
           AND user_id = ?
           AND status = 'requested'`,
        [download.id, download.user_id]
      );

      if (result.affectedRows === 1) {
        await connection.execute(
          `UPDATE download_quotas
           SET downloads_used = GREATEST(downloads_used - 1, 0)
           WHERE user_id = ?
             AND quota_date = ?`,
          [download.user_id, download.quota_date]
        );

        recovered++;
      }
    }

    await connection.commit();

    console.log(
      `Download recovery completed. Recovered: ${recovered}`
    );

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error("Download recovery rollback error:", rollbackError);
      }
    }

    console.error("Download recovery error:", error);

  } finally {
    if (connection) connection.release();
    isRunning = false;
  }
};

const startDownloadRecoveryScheduler = () => {
  if (recoveryInterval) return;

  console.log("Download recovery scheduler started.");

  // Recover stale downloads immediately after startup.
  runDownloadRecovery();

  // Recheck interrupted downloads every 15 minutes.
  recoveryInterval = setInterval(
    runDownloadRecovery,
    15 * 60 * 1000
  );

  if (typeof recoveryInterval.unref === "function") {
    recoveryInterval.unref();
  }
};

module.exports = {
  runDownloadRecovery,
  startDownloadRecoveryScheduler
};
