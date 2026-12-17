
const db = require("../config/db");

// Get all subscription plans
exports.getAllPlans = async (req, res) => {
  try {
    const [plans] = await db.execute(
      `SELECT
          id,
          name,
          description,
          price,
          duration_days
       FROM plans
       ORDER BY id ASC`
    );

    return res.json({
      success: true,
      count: plans.length,
      plans
    });

  } catch (error) {
    console.error("Get plans error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch subscription plans."
    });
  }
};
