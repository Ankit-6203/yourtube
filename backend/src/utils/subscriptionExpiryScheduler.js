const db = require("../config/db");

let isRunning = false;

const runSubscriptionExpiryJobs = async () => {
  if (isRunning) return;

  isRunning = true;

  try {
    // 1. Send reminders for subscriptions expiring within 3 days.
    await db.execute(
      `INSERT IGNORE INTO notifications
       (user_id, title, message, subscription_id, notification_type)
       SELECT
         s.user_id,
         'Subscription expiring soon',
         CONCAT(
           'Your ',
           p.name,
           ' subscription will expire on ',
           DATE_FORMAT(s.end_date, '%d %b %Y %h:%i %p'),
           '. Renew your plan to continue enjoying premium access.'
         ),
         s.id,
         'expiry_reminder'
       FROM subscriptions s
       INNER JOIN plans p ON p.id = s.plan_id
       WHERE s.status = 'active'
         AND s.start_date <= NOW()
         AND s.end_date > NOW()
         AND s.end_date <= DATE_ADD(NOW(), INTERVAL 3 DAY)`
    );

    // 2. Notify users whose subscriptions recently expired.
    await db.execute(
      `INSERT IGNORE INTO notifications
       (user_id, title, message, subscription_id, notification_type)
       SELECT
         s.user_id,
         'Subscription expired',
         CONCAT(
           'Your ',
           p.name,
           ' subscription has expired. Choose a plan to restore premium access.'
         ),
         s.id,
         'subscription_expired'
       FROM subscriptions s
       INNER JOIN plans p ON p.id = s.plan_id
       WHERE s.status = 'active'
         AND s.end_date IS NOT NULL
         AND s.end_date <= NOW()
`
    );

    // 3. Reconcile expired subscription statuses.
    await db.execute(
      `UPDATE subscriptions
       SET status = 'expired'
       WHERE status = 'active'
         AND end_date IS NOT NULL
         AND end_date <= NOW()`
    );

    console.log("Subscription expiry jobs completed.");

  } catch (error) {
    console.error("Subscription expiry scheduler error:", error);
  } finally {
    isRunning = false;
  }
};

const startSubscriptionExpiryScheduler = () => {
  console.log("Subscription expiry scheduler started.");

  // Run once when the server starts.
  runSubscriptionExpiryJobs();

  // Repeat every hour.
  setInterval(runSubscriptionExpiryJobs, 60 * 60 * 1000);
};

module.exports = {
  startSubscriptionExpiryScheduler,
  runSubscriptionExpiryJobs
};
