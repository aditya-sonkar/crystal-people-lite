import { NextResponse } from "next/server";
import { callFreeAI, extractJsonObject } from "@/lib/ai";
import { AICoachResult } from "@/lib/types";

interface CoachRequestBody {
  employeeName: string;
  department?: string;
  outputQuality: number;
  attendance: number;
  teamwork: number;
  comment: string;
  previousReview?: {
    review_month: string;
    overall_score: number;
    comment: string;
  } | null;
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as CoachRequestBody;

    if (!body.employeeName || !body.comment?.trim()) {
      return NextResponse.json(
        { error: "Please write a draft comment before running the AI Feedback Coach." },
        { status: 400 }
      );
    }

    const avg = ((body.outputQuality + body.attendance + body.teamwork) / 3).toFixed(2);

    const systemPrompt = `You are an expert Engineering & People Operations feedback coach at Crystal Group.
Your job is to review a manager's draft monthly check-in before it is shared with an employee.
Evaluate two things:
1. Score-Comment Alignment: Do the 1-5 scores (Output Quality, Attendance, Teamwork) match the tone and specifics of the written comment? Flag gaps (e.g., a 2/5 score with an uncritical "Good job" comment, or a 5/5 score with harsh criticism).
2. Actionability (SBI framework): Is the feedback specific, respectful, and clear on what to keep doing or improve?

Respond ONLY with valid JSON matching this exact schema:
{
  "alignmentStatus": "aligned" | "minor_gap" | "misaligned",
  "alignmentNote": "1-2 concise sentences explaining whether the comment matches the scores and any missing dimension.",
  "actionabilityScore": 1 | 2 | 3 | 4 | 5,
  "suggestedRewrite": "A constructive, human-sounding 2-3 sentence rewrite grounded strictly in the manager's facts and scores. Do not invent projects or metrics not mentioned.",
  "nextMonthFocus": ["Short concrete action 1", "Short concrete action 2"]
}`;

    const prevContext = body.previousReview
      ? `Previous month (${body.previousReview.review_month}) overall score: ${body.previousReview.overall_score}/5 — "${body.previousReview.comment}"`
      : "No previous review on record.";

    const userPrompt = `Employee: ${body.employeeName} (${body.department ?? "Team"})
Scores (1=Needs Support, 5=Exceptional):
- Output Quality: ${body.outputQuality}/5
- Attendance: ${body.attendance}/5
- Teamwork: ${body.teamwork}/5
- Average: ${avg}/5

Manager Draft Comment:
"${body.comment.trim()}"

Context:
${prevContext}`;

    const aiRes = await callFreeAI(systemPrompt, userPrompt);
    const parsed = extractJsonObject<Omit<AICoachResult, "provider">>(aiRes.text);

    const result: AICoachResult = {
      alignmentStatus: parsed.alignmentStatus ?? "aligned",
      alignmentNote: parsed.alignmentNote ?? "Feedback aligns with the selected scores.",
      actionabilityScore: Number(parsed.actionabilityScore) || 3,
      suggestedRewrite: parsed.suggestedRewrite ?? body.comment,
      nextMonthFocus: Array.isArray(parsed.nextMonthFocus) ? parsed.nextMonthFocus.slice(0, 3) : [],
      provider: aiRes.provider,
    };

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to run AI Feedback Coach.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
