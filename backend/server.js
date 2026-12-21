import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import connectDB from "./config/db.js";
import formRoutes from "./routes/formRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import ahilyanagarRoutes from "./routes/ahilyanagarRevenueRoutes.js";
import franchiseDashboardRoutes from "./routes/franchiseDashboardRoutes.js";
import adminAuthRoute from "./routes/admin-auth-route.js";

dotenv.config();

const app = express();

// Security headers & global rate limiter (300 requests / 15 min / IP)
// Admin auth route retains its own stricter adminAuthLimiter (10 / 15 min / IP).
app.use(helmet());
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests from this IP. Please try again later.",
  },
});
app.use(globalLimiter);

// Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[Request Log] ${req.method} ${req.originalUrl} - Status: ${res.statusCode} - Origin: ${req.headers.origin || 'N/A'} - Duration: ${duration}ms`);
  });
  next();
});

// Dynamic production CORS setup
const allowedOrigins = [
  "https://connplex-b2b-89ab.vercel.app",
  "https://connplex-b2b.vercel.app",
  "https://theconnplex.com",
  "https://www.theconnplex.com"
];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, health checks, curl)
    if (!origin) return callback(null, true);
    
    const isAllowed = allowedOrigins.includes(origin) || 
                      origin.endsWith(".vercel.app") ||
                      /^http:\/\/localhost:\d+$/.test(origin);
                      
    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    }
  },
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
}));

// Preflight OPTIONS handler
app.options("*", cors());

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Root route
app.get("/", (req, res) => {
  res.send("Backend Running");
});

// Forms API routes
app.use("/api/forms", formRoutes);
app.use("/api", userRoutes);
app.use(ahilyanagarRoutes);
app.use("/api", ahilyanagarRoutes);
app.use("/api", franchiseDashboardRoutes);
app.use("/api/admin", adminAuthRoute);

// Global Error Handler Middleware
app.use((err, req, res, next) => {
  console.error(`[Server Error] Path: ${req.path}. Error: ${err.message}`);
  
  if (res.headersSent) {
    return next(err);
  }
  
  const statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  res.status(statusCode).json({
    success: false,
    message: err.message
  });
});

const PORT = process.env.PORT || 5000;

// Start server after verifying required secrets and initializing database
const startServer = async () => {
  if (!process.env.ADMIN_JWT_SECRET || process.env.ADMIN_JWT_SECRET.trim().length === 0) {
    console.error("FATAL: ADMIN_JWT_SECRET environment variable is required to start the server.");
    process.exit(1);
  }
  console.log("Initializing database connection...");
  await connectDB();
  
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

startServer();