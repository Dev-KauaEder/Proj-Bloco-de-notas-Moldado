import "dotenv/config";
import app from "./app.js";
import { pool } from "./lib/db.js";
const port = Number(process.env.PORT || 5002);
const server = app.listen(port, () =>
  console.log(`API disponível em http://localhost:${port}`),
);
process.on("SIGINT", async () => {
  server.close();
  await pool.end();
  process.exit(0);
});
