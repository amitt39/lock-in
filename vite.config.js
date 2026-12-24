import { readFile } from "node:fs/promises";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";

// Ship the large registries as cacheable JSON. The authoring metadata and
// imported completion flags are never needed by the production UI.
const curriculumAssets = {
  name: "curriculum-assets",
  apply: "build",
  enforce: "pre",
  resolveId(source, importer) {
    if (!importer?.endsWith("/data/topics.js")) return;
    if (source === "./curriculum.json") return "\0roadmap:curriculum";
    if (source === "./tracks.json") return "\0roadmap:tracks";
  },
  async load(id) {
    if (!id.startsWith("\0roadmap:")) return;
    const name = id.slice("\0roadmap:".length) + ".json";
    const file = new URL(`./data/${name}`, import.meta.url);
    const data = JSON.parse(await readFile(file, "utf8"));
    const payload =
      name === "curriculum.json"
        ? {
            tasks: data.tasks,
            blocks: data.blocks.map(({ id, topicIds }) => ({ id, topicIds })),
            topics: data.topics.map(
              ({
                id,
                title,
                depth,
                promptId,
                promptTopic,
                prerequisites,
                track,
                scheduledDay,
                order,
                priority,
                stage,
              }) => ({
                id,
                title,
                depth,
                promptId,
                promptTopic,
                prerequisites,
                track,
                scheduledDay,
                order,
                priority,
                stage,
              }),
            ),
          }
        : data;
    const ref = this.emitFile({ type: "asset", name, source: JSON.stringify(payload) });
    return `export default await fetch(import.meta.ROLLUP_FILE_URL_${ref}).then(r => r.json());`;
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), curriculumAssets],
});
