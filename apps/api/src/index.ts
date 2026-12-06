import "dotenv/config";
import { createApp } from "./app.js";
import { getJwtSecret } from "./middleware/auth.js";

getJwtSecret();

const port = Number(process.env.PORT || 4000);
const app = createApp();

app.listen(port, () => {
  console.log(`DevStash API listening on http://localhost:${port}`);
});
