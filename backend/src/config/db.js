
const mysql = require("mysql2/promise");
const fs = require("fs");
require("dotenv").config();

const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  serverPublicKey: fs.readFileSync("/opt/homebrew/var/mysql/public_key.pem"),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

module.exports = db;
