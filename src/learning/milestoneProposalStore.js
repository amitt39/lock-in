export async function readMilestoneProposals(client, userId) {
  const { data, error } = await client.from("milestone_proposals")
    .select("id,draft,status,approved_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

export async function approveMilestoneProposal(client, proposalId) {
  const { data, error } = await client.rpc("approve_milestone_proposal", {
    p_proposal_id: proposalId,
  }).single();
  if (error) throw error;
  if (data?.id !== proposalId || data.status !== "approved") {
    throw new Error("Could not confirm proposal approval.");
  }
  return data;
}
