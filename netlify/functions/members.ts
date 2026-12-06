import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import membershipRoutes from "../../server/routes/membership";
import membersRoutes from "../../server/routes/members";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/members", membersRoutes);
  app.use("/api/membership", membershipRoutes);
});
