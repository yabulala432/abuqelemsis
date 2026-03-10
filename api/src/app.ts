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
    // Allow all origins. When `credentials: true` is used,
    // the `cors` package will echo the request `Origin` header.
    return callback(null, true);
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
