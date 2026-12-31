import { supportingGuides } from "../../data/syllabus.js";
import { useState } from "react";
import { Copy } from "lucide-react";

export default function TopicLearningGuide({ topic, className }) {
  if (!topic) return null;
  if (topic.learning) return <LearningGuide topic={topic} className={className} />;
  const guides = supportingGuides(topic);
  if (!guides.length) return null;

  return (
    <details className={`${className} py-1 text-sm`}>
      <summary className="cursor-pointer text-muted">Learning guides</summary>
      <ul className="mt-2 grid list-none gap-3">
        {guides.map((guide) => (
          <li key={guide.id}>
            <h3 className="font-medium">{guide.title}</h3>
            <LearningGuide topic={guide} />
          </li>
        ))}
      </ul>
    </details>
  );
}

function LearningGuide({ topic, className }) {
  const [copyStatus, setCopyStatus] = useState("");
  const { scope, doneWhen } = topic.learning;
  const prompt = [
    'Tutor me on "' + topic.title + '". Teach only the scope below.',
    scope,
    "Use this as my completion check: " + doneWhen,
    "Ask me to demonstrate the Done when criteria. If I get stuck, give a hint and let me retry. Once I meet the criteria, tell me I’m done and stop. Do not move on to another topic.",
  ].join("\n\n");

  async function copyPrompt() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("manual");
    }
  }

  return (
    <div className={className}>
      <p className="text-sm text-muted">
        <strong className="block font-semibold text-fg">Done when</strong>
        {doneWhen}
      </p>
      <div className="flex flex-wrap items-center gap-x-3">
        <button
          type="button"
          aria-label={"Copy learning prompt for " + topic.title}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-sm text-sm text-muted hover:text-fg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
          onClick={copyPrompt}
        >
          <Copy className="size-3.5 shrink-0" aria-hidden="true" />
          Copy learning prompt
        </button>
        <span role="status" className="text-xs text-muted">
          {copyStatus === "copied" && "Copied"}
          {copyStatus === "manual" && "Copy the prompt from the field below."}
        </span>
      </div>
      {copyStatus === "manual" && (
        <textarea
          aria-label={"Learning prompt for " + topic.title}
          className="mt-1 w-full min-w-0 rounded-md border border-line bg-surface p-2 text-sm"
          readOnly
          rows={5}
          value={prompt}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
