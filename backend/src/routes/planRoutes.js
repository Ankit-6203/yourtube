
const express = require("express");
const router = express.Router();

const {
  getAllPlans
} = require("../controllers/planController");

// Public route: Get all subscription plans
router.get("/", getAllPlans);

module.exports = router;
