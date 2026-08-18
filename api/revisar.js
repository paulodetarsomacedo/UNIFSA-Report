export async function POST(request) {
  if (!process.env.OPENAI_API_KEY) return Response.json({ error: 'OPENAI_API_KEY não configurada.' }, { status: 503 });
  try {
    const body = await request.json();
    const raw = body?.fields && typeof body.fields === 'object' ? body.fields : {};
    const fields = {};
    let total = 0;
    for (const [key, value] of Object.entries(raw)) {
      if (!/^[a-zA-Z0-9_-]{1,40}$/.test(key)) continue;
      const text = String(value || '').slice(0, 9000);
      total += text.length;
      if (total > 30000) break;
      fields[key] = text;
    }
    if (!Object.keys(fields).length) return Response.json({ fields: {} });

    const prompt = `Revise exclusivamente a ortografia, gramática, concordância, regência, maiúsculas/minúsculas e pontuação do texto radiográfico em português do Brasil.
REGRAS ABSOLUTAS:
- Preserve integralmente o significado clínico e cada linha/observação.
- Não crie, remova, substitua ou infira achados, diagnósticos, dentes, números, medidas, regiões, patologias ou recomendações.
- Não transforme possibilidade em certeza nem aumente a assertividade clínica.
- Preserve termos técnicos odontológicos.
- Preserve a estrutura de linhas; cada linha representa um item do laudo.
- Preserve prefixos como "DENTE 24:".
- Retorne SOMENTE um objeto JSON válido com a chave "fields", mantendo exatamente as mesmas chaves da entrada.

Tipo do exame: ${String(body.examType || '')}
Entrada:
${JSON.stringify({ fields })}`;

    const response = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-5.6',
        reasoning: { effort: 'low' },
        input: [
          { role: 'developer', content: 'Você é um revisor de português técnico odontológico. Corrija apenas linguagem; nunca altere conteúdo clínico.' },
          { role: 'user', content: prompt }
        ]
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.error?.message || 'Falha na API de revisão.');
    const text = data.output_text || (data.output || []).flatMap(x => x.content || []).filter(x => x.type === 'output_text').map(x => x.text || '').join('');
    const cleaned = String(text || '').trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim();
    const parsed = JSON.parse(cleaned);
    const out = {};
    for (const key of Object.keys(fields)) out[key] = typeof parsed?.fields?.[key] === 'string' ? parsed.fields[key] : fields[key];
    return Response.json({ fields: out });
  } catch (error) {
    return Response.json({ error: error.message || 'Erro ao revisar o texto.' }, { status: 500 });
  }
}
