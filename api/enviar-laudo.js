const DEFAULT_PROFESSOR = 'paulodetarso101@hotmail.com';

function safe(s){return String(s || '—').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]));}
function dateBR(v){if(!v)return '—';const [y,m,d]=String(v).split('-');return `${d}/${m}/${y}`;}
function examKey(label){return String(label||'RADIOGRÁFICO').toLocaleUpperCase('pt-BR');}

export async function POST(request) {
  const apiKey = process.env.RESEND_API_KEY;
  const professorEmail = process.env.PROFESSOR_EMAIL || DEFAULT_PROFESSOR;
  const from = process.env.RESEND_FROM;
  if (!apiKey || !from) {
    return Response.json({ error: 'Envio por e-mail ainda não configurado. Defina RESEND_API_KEY e RESEND_FROM.' }, { status: 503 });
  }
  try {
    const body = await request.json();
    const pdfBase64 = String(body.pdfBase64 || '');
    if (!pdfBase64 || pdfBase64.length > 12_000_000) return Response.json({ error: 'PDF ausente ou grande demais.' }, { status: 413 });
    const filename = String(body.filename || 'laudo-radiografico.pdf').replace(/[^a-zA-Z0-9À-ÿ._-]/g, '-').slice(0,180);
    const studentName = String(body.studentName || 'Aluno').slice(0,160);
    const patientName = String(body.patientName || 'Paciente').slice(0,160);
    const examLabel = String(body.examLabel || body.examType || 'Radiográfico').slice(0,80);
    const subject = `[UNIFSA • LAUDO EXTENSÃO] ${examKey(examLabel)} | ${studentName} | Paciente: ${patientName} | ${dateBR(body.examDate)}`;
    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#1b2b3d;line-height:1.5;max-width:680px">
        <div style="border-left:5px solid #214c79;padding-left:15px;margin-bottom:20px">
          <div style="font-size:12px;font-weight:bold;color:#079a39;letter-spacing:.08em">UNIFSA • EXTENSÃO • RADIOLOGIA ODONTOLÓGICA</div>
          <h2 style="margin:4px 0 0;color:#173a60">Novo laudo radiográfico acadêmico</h2>
        </div>
        <p>O arquivo PDF completo segue em anexo.</p>
        <table cellpadding="7" cellspacing="0" style="border-collapse:collapse;font-size:14px;width:100%;background:#f7f9fb;border:1px solid #dce4ea">
          <tr><td style="width:145px"><b>Tipo de exame</b></td><td>${safe(examLabel)}</td></tr>
          <tr><td><b>Aluno</b></td><td>${safe(studentName)}</td></tr>
          <tr><td><b>Matrícula</b></td><td>${safe(body.studentId)}</td></tr>
          <tr><td><b>Turma</b></td><td>${safe(body.classGroup)}</td></tr>
          <tr><td><b>Paciente</b></td><td>${safe(patientName)}</td></tr>
          <tr><td><b>Gênero</b></td><td>${safe(body.patientGender)}</td></tr>
          <tr><td><b>Data</b></td><td>${safe(dateBR(body.examDate))}</td></tr>
          ${body.region ? `<tr><td><b>Região</b></td><td>${safe(body.region)}</td></tr>` : ''}
        </table>
        <p style="font-size:12px;color:#6b7785">Atividade acadêmica de Extensão. Documento sujeito à avaliação e validação do professor responsável.</p>
      </div>`;

    const payload = {
      from,
      to: [professorEmail],
      subject,
      html,
      attachments: [{ filename, content: pdfBase64 }],
      headers: { 'X-UNIFSA-App': 'Laudos-Radiograficos-Extensao' }
    };
    if (body.studentEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.studentEmail))) payload.reply_to = String(body.studentEmail).slice(0,200);

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data?.message || data?.error || 'Falha no serviço de e-mail.');
    return Response.json({ ok: true, id: data.id || null, to: professorEmail, subject });
  } catch (error) {
    return Response.json({ error: error.message || 'Erro ao enviar laudo.' }, { status: 500 });
  }
}
