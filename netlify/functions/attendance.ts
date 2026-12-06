import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import attendanceRoutes from "../../server/routes/attendance";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/attendance", attendanceRoutes);
});
