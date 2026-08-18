# UNIFSA • Laudos Radiográficos — Extensão

Aplicação web/PWA mobile-first para elaboração acadêmica de laudos radiográficos nas modalidades:

- Radiografia panorâmica dos maxilares
- Radiografia periapical
- Radiografia interproximal

## O que mudou nesta V2

- Seleção visual do tipo de radiografia com três modelos específicos.
- Campos obrigatórios do paciente: **Nome do paciente, Gênero e Data**.
- Identificação do aluno: nome, matrícula, turma e e-mail opcional.
- Modelo Panorâmico dividido em:
  - Articulações temporo-mandibulares
  - Seios maxilares
  - Fossas nasais e septo nasal
  - Maxila
  - Mandíbula
  - Conclusão
- Modelos Periapical e Interproximal com:
  - Região / elementos
  - Dentes
  - Conclusão
- Uma observação por linha = um item no PDF.
- Em Periapical/Interproximal, linhas iniciadas por `DENTE 24:` têm o prefixo destacado em azul no PDF.
- Conclusões são exibidas com marcador verde.
- PDF A4 redesenhado conforme os modelos fornecidos pelo professor, com:
  - logo UNIFSA no canto superior esquerdo;
  - cabeçalho `LAUDO RADIOGRÁFICO`;
  - NOME DO PACIENTE, GÊNERO e DATA;
  - título específico do exame;
  - seções azuis e conclusão vermelha;
  - paginação automática quando necessário.
- Destino padrão do envio: **paulodetarso101@hotmail.com**.
- Assunto dos e-mails começa sempre por:
  - `[UNIFSA • LAUDO EXTENSÃO]`
- O assunto também identifica tipo do exame, aluno, paciente e data.
- Se o aluno preencher o e-mail, ele é usado como `Reply-To` no envio.
- Cabeçalho técnico de e-mail `X-UNIFSA-App: Laudos-Radiograficos-Extensao`.

## Publicação recomendada: Vercel

A interface principal é estática, porém o projeto usa duas rotas server-side dentro de `/api`:

- `/api/enviar-laudo` — envia o PDF por e-mail via Resend.
- `/api/revisar` — revisão gramatical avançada opcional via OpenAI.

Por isso, publique o projeto na **Vercel**.

### Deploy

1. Crie um repositório no GitHub.
2. Envie todos os arquivos desta pasta para o repositório.
3. Na Vercel, escolha **Add New → Project**.
4. Importe o repositório.
5. Framework Preset: **Other**.
6. Não configure build command.
7. Faça o deploy.

## Variáveis de ambiente

### Envio por e-mail

O e-mail do professor já está definido como fallback no código:

`paulodetarso101@hotmail.com`

Configure na Vercel:

```text
RESEND_API_KEY=re_...
RESEND_FROM=UNIFSA Laudos <laudos@seu-dominio.com.br>
```

Opcionalmente, para trocar o destino sem alterar o código:

```text
PROFESSOR_EMAIL=outro-email@dominio.com
```

**Importante:** para envio real a destinatários externos, configure no Resend um domínio que você controle e use esse domínio em `RESEND_FROM`.

### Revisão gramatical avançada

```text
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-5.6
```

Sem essa configuração, o aplicativo continua funcionando e faz normalização local de maiúsculas/minúsculas, espaços, pontuação e alguns termos odontológicos frequentes.

## Fluxo do aluno

1. Preencher dados do aluno e paciente.
2. Selecionar Panorâmica, Periapical ou Interproximal.
3. Importar a radiografia por arquivo, câmera, link ou QR Code.
4. Redigir uma observação por linha em cada seção.
5. Usar **Revisar português** se a API estiver configurada.
6. Marcar a confirmação acadêmica.
7. Salvar PDF, imprimir, compartilhar ou enviar diretamente para o professor.

## Impressão

O botão **Imprimir** usa a janela nativa do navegador/sistema. Em iPhone/iPad, uma impressora compatível com AirPrint e na mesma rede tende a aparecer no seletor de impressão. No computador da faculdade, a impressora previamente instalada no sistema aparecerá na janela de impressão do navegador.

## Privacidade

A radiografia carregada permanece no navegador e não é enviada para a API de revisão gramatical. A rota de revisão recebe apenas os campos textuais do laudo. O PDF só é enviado ao servidor quando o aluno toca explicitamente em **Enviar**.

## Observação acadêmica

O aplicativo é destinado a atividade acadêmica de Extensão. O conteúdo produzido pelo aluno deve ser avaliado e validado pelo professor responsável.
