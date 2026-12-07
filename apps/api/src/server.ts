import { createApp } from "./app";
import { config } from "./config";
import { startWorker } from "./worker";

const app = createApp();
startWorker();

app.listen(config.port, () => {
  console.log(`Smart Expense API listening on http://localhost:${config.port}`);
});
