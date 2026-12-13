import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import compression from "compression";
import { env } from "./config/env.js";
import { authRoutes, catalogRoutes, healthRoutes, householdRoutes, libraryRoutes, playbackRoutes } from "./routes/index.js";
import { homeOnly } from "./middleware/homeOnly.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";

const app = express();

// The website's /api proxy runs on this machine: req.ip is then the browser's
app.set("trust proxy", "loopback");

app.use(helmet());
// Cookies require credentials: true and an explicit origin
app.use(cors({ origin: env.frontendOrigin, credentials: true }));
app.use(cookieParser());
app.use(compression());
app.use(express.json({ limit: "50kb" }));

// Other devices only on the home Wi-Fi; this computer always
app.use(homeOnly);

app.use("/health", healthRoutes);
app.use("/auth", authRoutes);
app.use("/catalog", catalogRoutes);
app.use("/library", libraryRoutes);
app.use("/playback", playbackRoutes);
app.use("/household", householdRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
