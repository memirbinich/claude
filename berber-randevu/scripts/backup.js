'use strict';
// Manual backup: npm run backup
const path = require('node:path');
const fs = require('node:fs');
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { backupNow } = require('../src/jobs');
console.log('Yedek alındı:', backupNow());
