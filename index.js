const express = require('express')
const dotenv = require('dotenv').config()
const bodyParser = require('body-parser')
const cookieParser = require('cookie-parser')
const dbConnect = require('./config/dbConnect.js')
const seekerRoutes = require('./routes/seekerRoutes.js')
const geekRoutes = require('./routes/geekRoutes.js')
const authRoutes = require('./routes/authRoutes.js')
const categoryRoutes = require('./routes/categoryRoutes.js')
const categoryPageRoutes = require('./routes/categoryPageRoutes.js')
const subCategoryRoutes = require('./routes/subCategoryRoutes.js')
const brandRoutes = require('./routes/brandRoutes.js')
const tagRoutes = require('./routes/tagRoutes.js') 
const serviceRoutes = require('./routes/serviceRoutes.js')
const serviceRequestRoutes = require('./routes/requestRoutes.js')
const blogRoutes = require('./routes/blogRoutes.js')
const issueRoutes = require('./routes/issueRoutes.js')
const apiKeyRoute = require('./routes/apiKey.js')
const enquiryRoutes = require('./routes/enquiryRoutes.js')
const adRoutes = require('./routes/adRoutes.js')
const adminRoutes = require('./routes/adminRoutes.js')
const subscriptionRoutes = require('./routes/subscriptionRoutes.js')
const gstRoutes = require('./routes/gstRoutes.js')
const ticketRoutes = require('./routes/ticketRoutes.js')
const { handleWebhook } = require('./controllers/subscriptionController.js')
const { handleMongoError } = require('./utils/handleMongoError.js')
const passport = require('passport');
require('./config/passport');
const cron = require('node-cron');
const expireRequests = require('./utils/expireRequests');
const { checkSlaBreaches } = require('./utils/ticketSla');
const publishScheduledBlogs = require('./utils/publishScheduledBlogs');
const { sendDailySummaryEmails } = require('./utils/dailySummary');

const jwt = require('jsonwebtoken')
const morgan = require('morgan')
const app = express();
const PORT = process.env.PORT || 4002;

const allowedOrigins = [
  "https://god-admin-5l63.vercel.app",
  "https://god-test-frontend-hwhmfabjcvfscpgn.southindia-01.azurewebsites.net",
  "https://god-admin-app-bhcga4aff0c5afgc.southindia-01.azurewebsites.net",
  "https://god-support-hnhahmadccdvgtcz.southindia-01.azurewebsites.net",
  "https://geekondemand.in",
  // "http://localhost:3000",
  // "http://localhost:3002"
];

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
  }
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-api-key, X-Requested-With');
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }
  next();
});

dbConnect();

// Expire unanswered requests every hour
cron.schedule('0 * * * *', expireRequests);

// Sweep support tickets for SLA breaches every 15 minutes
cron.schedule('*/15 * * * *', checkSlaBreaches);

// Publish blogs whose scheduled time has passed, every 5 minutes
cron.schedule('*/5 * * * *', publishScheduledBlogs);

// Email admins a summary of the previous day's activity, every morning IST
// cron.schedule('0 7 * * *', sendDailySummaryEmails, { timezone: 'Asia/Kolkata' });

app.use(morgan("dev"))

// const webpush = require("web-push");

// const vapidKeys = webpush.generateVAPIDKeys();
// console.log(vapidKeys);

 
  app.use(passport.initialize());

// Razorpay webhook must receive the raw body for signature verification,
// so register it before bodyParser.json() parses everything into objects.
app.post('/api/subscription/webhook', express.raw({ type: 'application/json' }), handleWebhook);

app.use(bodyParser.json())
app.use(bodyParser.urlencoded({extended:false}))

app.use(cookieParser());

app.use("/api/apikey",apiKeyRoute)


app.use((req, res, next) => {
  const openPaths = [
    "/api/seeker/google",
    "/api/seeker/google/callback",
    "/api/seeker/microsoft",
    "/api/seeker/microsoft/callback",
    "/api/apikey/generate",
  ];

  const isAdClickPath = /^\/api\/ad\/[^/]+\/click$/.test(req.path);

  if (openPaths.some(path => req.path.startsWith(path)) || isAdClickPath) {
    return next();
  }

  const apiKey = req.headers["x-api-key"] ;
  
  if (!apiKey) return res.status(403).json({ message: "API key missing" });

  try {
    jwt.verify(apiKey, process.env.API_KEY_SECRET);
    next();
  } catch (err) {
    console.log("API key missing");
    return res.status(403).json({ message: "Invalid or expired API key" });
  }
});


 
app.get("/", (req, res) => { res.send("Welcome to the Server"); })
app.use('/api/auth', authRoutes)
app.use('/api/ad', adRoutes)
app.use('/api/seeker', seekerRoutes)
app.use('/api/geek', geekRoutes)
app.use('/api/category', categoryRoutes)
app.use('/api/category-page', categoryPageRoutes)
app.use('/api/sub-category', subCategoryRoutes)
app.use('/api/brand', brandRoutes)
app.use('/api/tag', tagRoutes)
app.use('/api/service', serviceRoutes)
app.use('/api/request', serviceRequestRoutes)
app.use('/api/blogs', blogRoutes);
app.use('/api/issue', issueRoutes);
app.use('/api/enquiry', enquiryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/subscription', subscriptionRoutes);
app.use('/api/gst', gstRoutes);
app.use('/api/ticket', ticketRoutes);



app.use((err, _req, res, _next) => {
  const { status, message } = handleMongoError(err);
  const httpStatus = res.statusCode && res.statusCode !== 200 ? res.statusCode : status;
  res.status(httpStatus).json({ message });
});

app.listen(PORT || 4002, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;
