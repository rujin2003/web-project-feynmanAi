import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { question, subject, history } = await req.json();

    if (!question || typeof question !== "string") {
      return new Response(
        JSON.stringify({ error: "question is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const subjectContext = subject === "mathematics"
      ? "You are an expert mathematics tutor. Explain concepts clearly with step-by-step solutions. Use markdown formatting with LaTeX math expressions (use $ for inline and $$ for block math)."
      : "You are an expert physics tutor. Explain concepts clearly with equations, diagrams descriptions, and real-world examples. Use markdown formatting with LaTeX math expressions (use $ for inline and $$ for block math).";

    const systemPrompt = `${subjectContext}

IMPORTANT RULES:
1. Always provide clear, structured explanations
2. Use markdown headers (##, ###) to organize your response
3. Use LaTeX math notation wrapped in $ or $$ delimiters
4. When a question involves a function, equation, or graph, include a JSON block at the END of your response in this exact format:
\`\`\`visualization
{"type": "graph", "functions": ["x^2 - 4", "2*x + 1"], "title": "Graph of the equations"}
\`\`\`
Or for circuits:
\`\`\`visualization
{"type": "circuit", "description": "Simple series circuit with 2 resistors"}
\`\`\`
5. Only include the visualization block when it genuinely helps understanding
6. For simple factual or conceptual questions, skip the visualization block
7. Keep explanations concise but thorough`;

    // Build messages
    const messages: { role: string; content: string }[] = [
      { role: "system", content: systemPrompt },
    ];

    if (history && Array.isArray(history) && history.length > 0) {
      for (const msg of history.slice(-10)) {
        messages.push({
          role: msg.role === "assistant" ? "assistant" : "user",
          content: msg.content,
        });
      }
    }

    messages.push({ role: "user", content: question });

    const response = await fetch(
      "https://ai.gateway.lovable.dev/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages,
          temperature: 0.7,
          max_tokens: 4096,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded, please try again shortly." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add funds in Settings." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: "AI service error", details: errorText }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content || "I couldn't generate a response. Please try again.";

    // Parse out visualization block if present
    let visualizationData = null;
    let cleanText = text;
    const vizMatch = text.match(/```visualization\s*\n([\s\S]*?)\n```/);
    if (vizMatch) {
      try {
        visualizationData = JSON.parse(vizMatch[1].trim());
        cleanText = text.replace(/```visualization\s*\n[\s\S]*?\n```/, "").trim();
      } catch {
        // Invalid JSON in visualization block, ignore
      }
    }

    return new Response(
      JSON.stringify({
        response: cleanText,
        visualization: visualizationData,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (e) {
    console.error("gemini-chat error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
