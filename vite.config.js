import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const { LOCK_IN_AGENT_PORT = "4174" } = loadEnv(mode, process.cwd(), "LOCK_IN_AGENT_PORT");
  const agent = `http://127.0.0.1:${LOCK_IN_AGENT_PORT}`;
  const proxy = { "/api/today-plan": agent, "/api/task-selection": agent };
  return {
    plugins: [react(), tailwindcss()],
    server: { proxy },
    preview: { proxy },
  };
});
