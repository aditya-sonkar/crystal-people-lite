import { NextResponse } from "next/server";
import { callFreeAI, extractJsonObject } from "@/lib/ai";
import { AIDigestResult, Review } from "@/lib/types";

interface DigestRequestBody {
  employeeName: string;
  title?: string;
  reviews: Review[];
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as DigestRequestBody;

    if (!body.employeeName || !Array.isArray(body.reviews) || body.reviews.length === 0) {
      return NextResponse.json(
        { error: "At least one monthly review is required to generate a growth digest." },
        { status: 400 }
      );
    }

    const chronological = [...body.reviews].sort((a, b) =>
      a.review_month.localeCompare(b.review_month)
    );

    const systemPrompt = `You are a thoughtful career growth coach at Crystal Group.
Analyze an employee's monthly check-in history (scores from 1-5 on Output Quality, Attendance, Teamwork + manager comments) and synthesize patterns across time.
Stay strictly grounded in the provided scores and comments — do not invent achievements.

Respond ONLY with valid JSON matching this exact schema:
{
  "headline": "One encouraging, accurate 8-12 word summary of their recent trajectory.",
  "topStrength": "1-2 sentences identifying their most consistent strength across months.",
  "watchOutArea": "1-2 sentences identifying any dip, plateau, or dimension needing attention (or a stretch goal if all scores are 5/5).",
  "nextMonthGoals": ["Concrete goal 1 for next check-in", "Concrete goal 2 for next check-in"],
  "trendSummary": "2 sentences summarizing score movement from earliest to latest month."
}`;

    const historyText = chronological
      .map(
        (r) =>
          `- ${r.review_month}: Output=${r.output_quality}/5, Attendance=${r.attendance}/5, Teamwork=${r.teamwork}/5 (Avg ${r.overall_score}/5) | Manager note: "${r.comment}"`
      )
      .join("\n");

    const userPrompt = `Employee: ${body.employeeName} (${body.title ?? "Team Member"})
Monthly Check-in History (oldest to newest):
${historyText}`;

    const aiRes = await callFreeAI(systemPrompt, userPrompt);
    const parsed = extractJsonObject<Omit<AIDigestResult, "provider">>(aiRes.text);

    const result: AIDigestResult = {
      headline: parsed.headline ?? "Steady monthly performance progression",
      topStrength: parsed.topStrength ?? "Consistent delivery across review cycles.",
      watchOutArea: parsed.watchOutArea ?? "Continue maintaining balance across all three metrics.",
      nextMonthGoals: Array.isArray(parsed.nextMonthGoals) ? parsed.nextMonthGoals.slice(0, 3) : [],
      trendSummary: parsed.trendSummary ?? "Review history analyzed across available check-ins.",
      provider: aiRes.provider,
    };

    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate AI Growth Digest.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
