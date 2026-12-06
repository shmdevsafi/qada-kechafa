import { createNetlifyHandler } from "../../server/lib/netlifyFunction";
import pendingRegistrationsRoutes from "../../server/routes/pendingRegistrations";

export const handler = createNetlifyHandler((app) => {
  app.use("/api/pending-registrations", pendingRegistrationsRoutes);
});
