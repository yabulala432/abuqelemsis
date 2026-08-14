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
const { JWT_SECRET, NODE_ENV, CORS_ALLOW_ALL, CORS_ORIGINS } = config;

const app: Application = express();

/**
 * Allowed CORS origins
 */
const defaultAllowedOrigins: string[] = [
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:5174",
  "http://localhost:5176",
  "http://10.98.35.175",
  "http://10.222.68.254",
  "https://abuqelemsis-app.vercel.app",
];

const normalizeOrigin = (value: string) => value.trim().replace(/\/$/, "");

const allowedOrigins = Array.from(
  new Set(
    [...defaultAllowedOrigins, ...CORS_ORIGINS.split(",")]
      .map(normalizeOrigin)
      .filter(Boolean),
  ),
);

/**
 * CORS options
 */
const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // When `credentials: true` is used, the `cors` package will echo the request
    // `Origin` header when `origin` is `true`.
    if (CORS_ALLOW_ALL) return callback(null, true);

    // Allow non-browser clients (curl/Postman) that don't send an Origin header.
    if (!origin) return callback(null, true);

    const normalized = normalizeOrigin(origin);
    if (allowedOrigins.includes(normalized)) return callback(null, true);

    return callback(new Error(`CORS blocked for origin: ${origin}`));
  },
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "Accept",
    "X-Requested-With",
  ],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  // credentials: true,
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
// trust proxy when in production (needed for secure cookies behind proxies)
if (NODE_ENV === "production") app.set("trust proxy", 1);
app.use(
  session({
    secret: JWT_SECRET!,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: NODE_ENV === "production",
      httpOnly: true,
      // allow cross-site cookies in production (requires HTTPS)
      sameSite: NODE_ENV === "production" ? "none" : "lax",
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

app.get("/", (_req, res) => {
  res.json({
    status: "ok",
    service: "abuqelemsis-api",
    health: "/api/health",
  });
});

app.get("/favicon.ico", (_req, res) => {
  res.status(204).end();
});

app.use("/auth", authRoutes);
app.use("/api", routes);
app.use("/api", healthRoutes);

/**
 * Error handler
 */
app.use(errorHandler);

export default app;
