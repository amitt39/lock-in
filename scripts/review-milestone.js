import { reviewConfiguredAccount } from "../server/milestoneReviewer.js";

try {
  const result = await reviewConfiguredAccount(process.env);
  console.log("Milestone reviewer: " + result);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
