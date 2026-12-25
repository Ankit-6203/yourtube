const Razorpay = require("razorpay");
const crypto = require("crypto");
const db = require("../config/db");

const getRazorpay = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error("Razorpay API credentials are not configured.");
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret
  });
};

const safeCompare = (received, expected) => {
  const receivedBuffer = Buffer.from(received || "");
  const expectedBuffer = Buffer.from(expected || "");

  return (
    receivedBuffer.length === expectedBuffer.length &&
    crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
  );
};

// Create Razorpay order
exports.createOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const planId = Number(req.body.planId);

    if (!Number.isSafeInteger(planId) || planId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid subscription plan."
      });
    }

    const [plans] = await db.execute(
      `SELECT id, name, price, duration_days
       FROM plans
       WHERE id = ?`,
      [planId]
    );

    if (!plans.length) {
      return res.status(404).json({
        success: false,
        message: "Subscription plan not found."
      });
    }

    const plan = plans[0];
    const amount = Number(plan.price);
    const durationDays = Number(plan.duration_days);

    if (
      !Number.isFinite(amount) ||
      amount <= 0 ||
      !Number.isInteger(durationDays) ||
      durationDays <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "This plan cannot be purchased through online payment."
      });
    }

    const amountPaise = Math.round(amount * 100);

    if (!Number.isSafeInteger(amountPaise)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan amount."
      });
    }

    const razorpay = getRazorpay();

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `yt_${userId}_${Date.now()}`,
      notes: {
        user_id: String(userId),
        plan_id: String(plan.id),
        plan_name: plan.name
      }
    });

    // Validate the order returned by Razorpay before saving it.
    if (
      !order?.id ||
      Number(order.amount) !== amountPaise ||
      order.currency !== "INR"
    ) {
      throw new Error("Razorpay returned an invalid order response.");
    }

    await db.execute(
      `INSERT INTO payments
       (user_id, plan_id, order_id, amount, currency, status)
       VALUES (?, ?, ?, ?, 'INR', 'created')`,
      [userId, plan.id, order.id, amount.toFixed(2)]
    );

    return res.status(201).json({
      success: true,
      message: "Payment order created.",
      order: {
        id: order.id,
        amount: order.amount,
        currency: order.currency
      },
      keyId: process.env.RAZORPAY_KEY_ID,
      plan: {
        id: plan.id,
        name: plan.name,
        amount
      }
    });

  } catch (error) {
    console.error("Create payment order error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create payment order."
    });
  }
};

// Complete a payment and activate subscription exactly once
const completePayment = async ({
  orderId,
  paymentId,
  amountPaise,
  currency,
  userId = null
}) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [payments] = await connection.execute(
      `SELECT *
       FROM payments
       WHERE order_id = ?
       FOR UPDATE`,
      [orderId]
    );

    if (!payments.length) {
      throw new Error("Payment order not found.");
    }

    const payment = payments[0];

    if (userId && String(payment.user_id) !== String(userId)) {
      throw new Error("Payment does not belong to this user.");
    }

    if (
      Number(amountPaise) !== Math.round(Number(payment.amount) * 100) ||
      currency !== payment.currency
    ) {
      throw new Error("Payment amount or currency mismatch.");
    }

    if (payment.status === "success") {
      if (payment.payment_id !== paymentId) {
        throw new Error("Payment order was already completed.");
      }

      await connection.commit();

      return {
        alreadyCompleted: true,
        subscriptionId: payment.subscription_id
      };
    }

    if (payment.status !== "created") {
      throw new Error("Payment is not eligible for activation.");
    }

    // Lock the user row to serialize simultaneous purchases.
    await connection.execute(
      "SELECT id FROM users WHERE id = ? FOR UPDATE",
      [payment.user_id]
    );

    const [plans] = await connection.execute(
      `SELECT id, name, duration_days
       FROM plans
       WHERE id = ?`,
      [payment.plan_id]
    );

    if (!plans.length || Number(plans[0].duration_days) <= 0) {
      throw new Error("Purchased subscription plan is invalid.");
    }

    const durationDays = Number(plans[0].duration_days);

    // Replace existing active subscriptions only after verified payment.
    await connection.execute(
      `UPDATE subscriptions
       SET status = 'cancelled'
       WHERE user_id = ?
         AND status = 'active'`,
      [payment.user_id]
    );

    const [subscriptionResult] = await connection.execute(
      `INSERT INTO subscriptions
       (user_id, plan_id, start_date, end_date, status, auto_renew)
       VALUES (
         ?, ?,
         NOW(),
         DATE_ADD(NOW(), INTERVAL ? DAY),
         'active',
         0
       )`,
      [payment.user_id, payment.plan_id, durationDays]
    );

    await connection.execute(
      `UPDATE payments
       SET payment_id = ?,
           subscription_id = ?,
           status = 'success',
           failure_reason = NULL
       WHERE id = ?`,
      [paymentId, subscriptionResult.insertId, payment.id]
    );

    // Notify the user after successful subscription activation.
    await connection.execute(
      `INSERT INTO notifications
       (user_id, title, message, subscription_id, notification_type)
       VALUES (?, ?, ?, ?, ?)`,
      [
        payment.user_id,
        "Payment successful",
        `Your ${plans[0].name} subscription is now active. Amount: INR ${Number(payment.amount).toFixed(2)}.`,
        subscriptionResult.insertId,
        "payment_success"
      ]
    );

    await connection.commit();

    return {
      alreadyCompleted: false,
      subscriptionId: subscriptionResult.insertId
    };

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }
};

// Record a failed payment attempt without closing the order.
// A customer may retry the same Razorpay order.
const recordPaymentFailure = async ({
  orderId,
  paymentId,
  errorCode,
  errorDescription,
  errorReason
}) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [payments] = await connection.execute(
      `SELECT id, status
       FROM payments
       WHERE order_id = ?
       FOR UPDATE`,
      [orderId]
    );

    if (!payments.length) {
      throw new Error("Payment order not found for failed attempt.");
    }

    const payment = payments[0];

    // Never overwrite an already successful payment.
    if (payment.status === "created") {
      const failureDetails = JSON.stringify({
        payment_id: paymentId || null,
        error_code: errorCode || null,
        error_description: errorDescription || null,
        error_reason: errorReason || null
      }).slice(0, 4000);

      await connection.execute(
        `UPDATE payments
         SET failure_reason = ?
         WHERE id = ?
           AND status = 'created'`,
        [failureDetails, payment.id]
      );
    }

    await connection.commit();

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }
};


// Get authenticated user's payment history
exports.getPaymentHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const search = (req.query.search || "").trim();
    const status = (req.query.status || "").trim().toLowerCase();

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const offset = (page - 1) * limit;

    const allowedStatuses = ["created", "success", "failed", "refunded"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment status filter."
      });
    }

    const conditions = ["p.user_id = ?"];
    const values = [userId];

    if (status) {
      conditions.push("p.status = ?");
      values.push(status);
    }

    if (search) {
      conditions.push(`(
        p.payment_id LIKE ?
        OR p.order_id LIKE ?
        OR pl.name LIKE ?
      )`);

      const searchValue = `%${search}%`;
      values.push(searchValue, searchValue, searchValue);
    }

    const whereClause = conditions.join(" AND ");

    const [countRows] = await db.execute(
      `SELECT COUNT(*) AS total
       FROM payments p
       LEFT JOIN plans pl ON pl.id = p.plan_id
       WHERE ${whereClause}`,
      values
    );

    const [payments] = await db.execute(
      `SELECT
         p.id,
         p.order_id,
         p.payment_id,
         p.amount,
         p.refunded_amount,
         p.currency,
         p.status,
         p.failure_reason,
         p.created_at,
         p.updated_at,
         p.subscription_id,
         pl.name AS plan_name,
         s.start_date AS subscription_start,
         s.end_date AS subscription_end
       FROM payments p
       LEFT JOIN plans pl ON pl.id = p.plan_id
       LEFT JOIN subscriptions s ON s.id = p.subscription_id
       WHERE ${whereClause}
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT ? OFFSET ?`,
      [...values, limit, offset]
    );

    const total = Number(countRows[0]?.total) || 0;

    return res.json({
      success: true,
      payments,
      count: payments.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    });

  } catch (error) {
    console.error("User payment history error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load payment history."
    });
  }
};

// Verify Razorpay Checkout payment
exports.verifyPayment = async (req, res) => {
  try {
    const userId = req.user.id;

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    } = req.body;

    if (
      typeof razorpay_order_id !== "string" ||
      !razorpay_order_id.trim() ||
      typeof razorpay_payment_id !== "string" ||
      !razorpay_payment_id.trim() ||
      typeof razorpay_signature !== "string" ||
      !/^[a-f0-9]{64}$/i.test(razorpay_signature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Incomplete payment verification details."
      });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keySecret) {
      throw new Error("Razorpay secret is not configured.");
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    if (!safeCompare(razorpay_signature, expectedSignature)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature."
      });
    }

    const razorpay = getRazorpay();

    const paymentDetails = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (
      paymentDetails.order_id !== razorpay_order_id ||
      paymentDetails.status !== "captured"
    ) {
      return res.status(409).json({
        success: false,
        message: "Payment has not been captured yet."
      });
    }

    const result = await completePayment({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      amountPaise: paymentDetails.amount,
      currency: paymentDetails.currency,
      userId
    });

    return res.json({
      success: true,
      message: result.alreadyCompleted
        ? "Payment was already verified."
        : "Payment verified and subscription activated.",
      subscriptionId: result.subscriptionId
    });

  } catch (error) {
    console.error("Payment verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify payment."
    });
  }
};


// Process a successfully completed Razorpay refund exactly once.
const processRefund = async ({
  refundId,
  paymentId,
  amountPaise,
  currency
}) => {
  if (
    typeof refundId !== "string" ||
    !refundId.trim() ||
    typeof paymentId !== "string" ||
    !paymentId.trim() ||
    !(
      (typeof amountPaise === "number" && Number.isSafeInteger(amountPaise)) ||
      (typeof amountPaise === "string" && /^\d+$/.test(amountPaise))
    ) ||
    Number(amountPaise) <= 0
  ) {
    throw new Error("Invalid refund details.");
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [payments] = await connection.execute(
      `SELECT *
       FROM payments
       WHERE payment_id = ?
       FOR UPDATE`,
      [paymentId]
    );

    if (!payments.length) {
      throw new Error("Refund payment record not found.");
    }

    const payment = payments[0];
    const refundAmount = Number(amountPaise);
    const paidAmountPaise = Math.round(Number(payment.amount) * 100);

    if (
      !["success", "refunded"].includes(payment.status) ||
      !Number.isSafeInteger(paidAmountPaise) ||
      paidAmountPaise <= 0
    ) {
      throw new Error("Payment is not eligible for refund processing.");
    }

    if (currency && currency !== payment.currency) {
      throw new Error("Refund currency does not match payment currency.");
    }

    // Insert the refund only once. The unique refund ID protects retries.
    const [insertResult] = await connection.execute(
      `INSERT IGNORE INTO payment_refunds
       (payment_record_id, refund_id, amount_paise, currency, status)
       VALUES (?, ?, ?, ?, 'processed')`,
      [payment.id, refundId.trim(), refundAmount, payment.currency]
    );

    if (insertResult.affectedRows === 0) {
      const [existingRefunds] = await connection.execute(
        `SELECT payment_record_id, amount_paise, currency
         FROM payment_refunds
         WHERE refund_id = ?
         FOR UPDATE`,
        [refundId.trim()]
      );

      if (
        !existingRefunds.length ||
        String(existingRefunds[0].payment_record_id) !== String(payment.id) ||
        Number(existingRefunds[0].amount_paise) !== refundAmount ||
        existingRefunds[0].currency !== payment.currency
      ) {
        throw new Error("Refund ID conflicts with an existing refund record.");
      }

      await connection.commit();
      return { duplicate: true };
    }

    const [refundTotals] = await connection.execute(
      `SELECT COALESCE(SUM(amount_paise), 0) AS total_refunded
       FROM payment_refunds
       WHERE payment_record_id = ?`,
      [payment.id]
    );

    const totalRefundedPaise = Number(refundTotals[0].total_refunded);

    if (
      !Number.isSafeInteger(totalRefundedPaise) ||
      totalRefundedPaise > paidAmountPaise
    ) {
      throw new Error("Total refunds exceed the original payment amount.");
    }

    const isFullyRefunded = totalRefundedPaise === paidAmountPaise;
    const refundedAmount = (totalRefundedPaise / 100).toFixed(2);

    await connection.execute(
      `UPDATE payments
       SET refunded_amount = ?,
           status = ?
       WHERE id = ?`,
      [
        refundedAmount,
        isFullyRefunded ? "refunded" : "success",
        payment.id
      ]
    );

    // Cancel only the subscription created by this payment.
    if (isFullyRefunded && payment.subscription_id) {
      await connection.execute(
        `UPDATE subscriptions
         SET status = 'cancelled'
         WHERE id = ?
           AND user_id = ?
           AND status = 'active'`,
        [payment.subscription_id, payment.user_id]
      );
    }

    await connection.commit();

    return {
      duplicate: false,
      fullyRefunded: isFullyRefunded,
      refundedAmount
    };

  } catch (error) {
    await connection.rollback();
    throw error;

  } finally {
    connection.release();
  }
};

// Razorpay webhook
exports.handleWebhook = async (req, res) => {
  let eventId = null;
  let processingToken = null;

  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
      return res.status(500).json({
        success: false,
        message: "Webhook secret is not configured."
      });
    }

    if (!Buffer.isBuffer(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook request body."
      });
    }

    const receivedSignature = req.headers["x-razorpay-signature"];

    if (
      typeof receivedSignature !== "string" ||
      !/^[a-f0-9]{64}$/i.test(receivedSignature)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature format."
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(req.body)
      .digest("hex");

    if (!safeCompare(receivedSignature.toLowerCase(), expectedSignature)) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature."
      });
    }

    const headerEventId = req.headers["x-razorpay-event-id"];

    if (
      typeof headerEventId !== "string" ||
      !headerEventId.trim() ||
      headerEventId.trim().length > 150
    ) {
      return res.status(400).json({
        success: false,
        message: "Missing or invalid webhook event ID."
      });
    }

    eventId = headerEventId.trim();

    const event = JSON.parse(req.body.toString("utf8"));

    if (!event || typeof event.event !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook event payload."
      });
    }

    const paymentDetails = event.payload?.payment?.entity;
    const refundEventDetails = event.payload?.refund?.entity;

    const webhookOrderId = paymentDetails?.order_id || null;
    const webhookPaymentId =
      paymentDetails?.id || refundEventDetails?.payment_id || null;

    await db.execute(
      `INSERT IGNORE INTO razorpay_webhook_events
       (event_id, event_type, order_id, payment_id)
       VALUES (?, ?, ?, ?)`,
      [
        eventId,
        event.event,
        webhookOrderId,
        webhookPaymentId
      ]
    );

    // Generate a unique ownership token for this processing attempt.
    processingToken = crypto.randomUUID();

    // Atomically claim the event.
    // A processing event can only be reclaimed after five minutes.
    const [claimResult] = await db.execute(
      `UPDATE razorpay_webhook_events
       SET processing_status = 'processing',
           processing_token = ?,
           error_message = NULL
       WHERE event_id = ?
         AND (
           processing_status IN ('received', 'failed')
           OR (
             processing_status = 'processing'
             AND updated_at <= DATE_SUB(NOW(), INTERVAL 5 MINUTE)
           )
         )`,
      [processingToken, eventId]
    );

    if (claimResult.affectedRows !== 1) {
      const [existingEvents] = await db.execute(
        `SELECT processing_status
         FROM razorpay_webhook_events
         WHERE event_id = ?`,
        [eventId]
      );

      if (!existingEvents.length) {
        throw new Error("Webhook event record not found.");
      }

      if (existingEvents[0].processing_status === "processed") {
        return res.json({
          success: true,
          received: true,
          duplicate: true
        });
      }

      // Another request currently owns the event.
      // Return 500 so Razorpay can retry if the owner crashes.
      return res.status(500).json({
        success: false,
        message: "Webhook event is currently being processed. Retry later."
      });
    }

    if (
      event.event === "payment.captured" ||
      event.event === "payment.failed"
    ) {
      if (!paymentDetails?.order_id || !paymentDetails?.id) {
        throw new Error("Incomplete payment event.");
      }

      if (event.event === "payment.captured") {
        if (paymentDetails.status !== "captured") {
          throw new Error("Payment capture status is invalid.");
        }

        await completePayment({
          orderId: paymentDetails.order_id,
          paymentId: paymentDetails.id,
          amountPaise: paymentDetails.amount,
          currency: paymentDetails.currency
        });
      } else {
        await recordPaymentFailure({
          orderId: paymentDetails.order_id,
          paymentId: paymentDetails.id,
          errorCode: paymentDetails.error_code,
          errorDescription: paymentDetails.error_description,
          errorReason: paymentDetails.error_reason
        });
      }
    }

    if (event.event === "refund.processed") {
      const refundDetails = event.payload?.refund?.entity;

      if (
        !refundDetails?.id ||
        !refundDetails?.payment_id ||
        refundDetails.status !== "processed"
      ) {
        throw new Error("Incomplete or invalid processed refund event.");
      }

      await processRefund({
        refundId: refundDetails.id,
        paymentId: refundDetails.payment_id,
        amountPaise: refundDetails.amount,
        currency: refundDetails.currency
      });
    }

    // Only the current token owner may mark the event processed.
    const [completeResult] = await db.execute(
      `UPDATE razorpay_webhook_events
       SET processing_status = 'processed',
           processing_token = NULL,
           processed_at = NOW(),
           error_message = NULL
       WHERE event_id = ?
         AND processing_status = 'processing'
         AND processing_token = ?`,
      [eventId, processingToken]
    );

    if (completeResult.affectedRows !== 1) {
      throw new Error("Webhook processing ownership was lost.");
    }

    return res.json({
      success: true,
      received: true
    });

  } catch (error) {
    console.error("Razorpay webhook error:", error);

    // Only the current owner may mark its attempt as failed.
    if (eventId && processingToken) {
      try {
        await db.execute(
          `UPDATE razorpay_webhook_events
           SET processing_status = 'failed',
               processing_token = NULL,
               error_message = ?
           WHERE event_id = ?
             AND processing_status = 'processing'
             AND processing_token = ?`,
          [
            String(error.message || "Unknown webhook error").slice(0, 2000),
            eventId,
            processingToken
          ]
        );
      } catch (trackingError) {
        console.error(
          "Webhook failure tracking error:",
          trackingError
        );
      }
    }

    return res.status(500).json({
      success: false,
      message: "Webhook processing failed."
    });
  }
};
