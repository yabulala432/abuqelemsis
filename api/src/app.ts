import express, { Application } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import compression from "compression";
import morgan from "morgan";
import passport from "passport";
import session from "express-session";
import routes from "./routes";
import healthRoutes from "./modules/health/health.routes";
import authRoutes from "./modules/auth/auth.routes";
import { errorHandler } from "./middlewares/error.middleware";
import passportConfig from "./utils/passport/passport";
import config from "./config/api.config";
const { JWT_SECRET, NODE_ENV } = config;

const app: Application = express();

/**
 * Allowed CORS origins
 */
const allowedOrigins: string[] = [
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173/",
  "http://localhost:5174",
  "http://localhost:5176",
  "http://10.98.35.175",
  "http://10.222.68.254",
];

/**
 * CORS options
 */
const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // allow everything in non-production
    if (NODE_ENV !== "production") {
      return callback(null, true);
    }

    // allow requests with no origin (curl, server-to-server)
    if (!origin) return callback(null, true);

    try {
      const parsed = new URL(origin);
      const host = parsed.hostname;

      // allow explicit origins listed or any origin that matches the host IP
      if (
        allowedOrigins.includes(origin) ||
        host === "10.222.68.254" ||
        host.startsWith("10.")
      ) {
        return callback(null, true);
      }
    } catch (err) {
      // fallthrough to deny
    }

    return callback(new Error("Not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  credentials: true,
  optionsSuccessStatus: 204,
};

/**
 * Middlewares
 */
app.use(cors(corsOptions));
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(compression());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

/**
 * Static files
 */
app.use("/uploads", express.static("uploads"));
app.use("/public", express.static("public"));

/**
 * Passport and Session
 */
app.use(
  session({
    secret: JWT_SECRET!,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: NODE_ENV === "production",
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    },
  }),
);
app.use(cookieParser());
app.use(passport.initialize());
app.use(passport.session());

passport.use("local", passportConfig.localStrategy);
passport.use("jwt", passportConfig.jwtStrategy);

passport.serializeUser((user: any, done) => {
  done(null, user);
});
passport.deserializeUser((user: any, done) => {
  done(null, user);
});

/**
 * Routes
 */

app.use("/auth", authRoutes);
app.use("/api", routes);
app.use("/api", healthRoutes);

/**
 * Error handler
 */
app.use(errorHandler);

export default app;
