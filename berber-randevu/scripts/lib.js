'use strict';
const path = require('node:path');
const fs = require('node:fs');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { db } = require('../src/db');
const { passwordProblem } = require('../src/security');
const { createBusiness, slugify, DEFAULT_HOURS } = require('../src/accounts');

module.exports = { db, createBusiness, slugify, DEFAULT_HOURS, passwordProblem };
