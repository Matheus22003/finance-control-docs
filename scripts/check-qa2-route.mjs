// Sonda somente a página pública. Nunca recebe um convite nem chama o resgate.
import { createHash } from 'node:crypto';
import { get } from 'node:https';
import { pathToFileURL } from 'node:url';

const route = '/api/v1/auth/qa-access?ngsw-bypass=true';

async function readPage(origin, request) {
  const response = await new Promise((resolve, reject) => {
    request(new URL(route, origin), {
      headers: { Accept: 'text/html', 'Cache-Control': 'no-cache, no-store' },
      agent: false, rejectUnauthorized: true, signal: AbortSignal.timeout(8000),
    }, resolve).on('error', reject);
  });
  const bytes = [];
  let size = 0;
  for await (const chunk of response) {
    size += chunk.length;
    if (size > 65536) throw new Error('response-limit');
    bytes.push(chunk);
  }
  return { status: response.statusCode, headers: response.headers, html: Buffer.concat(bytes).toString('utf8') };
}

function inspect({ status, headers, html }, state) {
  if (headers['set-cookie'] !== undefined || headers.location !== undefined) return 'FAIL efeito-inesperado';
  if (headers.age !== undefined && headers.age !== '0') return 'FAIL cache';
  const bypass = headers['x-qa-worker-bypass'];
  if (state !== 'landing' && bypass !== undefined) return 'FAIL sinal-contraditorio';
  // A autenticação padrão pode responder 401 mesmo sem uma rota registrada.
  if (state === 'denied') {
    return status === 401 && /^application\/(?:problem\+)?json(?:;|$)/i.test(headers['content-type'] ?? '')
      ? 'PASS acesso-anonimo-negado' : 'FAIL recusa-nao-comprovada';
  }
  if (state === 'closed' && status === 401) return 'FAIL confirmar-fechamento-no-host';
  // O BFF também define estes cabeçalhos antes de recusar uma janela fechada.
  const cache = (headers['cache-control'] ?? '').toLowerCase().split(',').map(x => x.trim());
  if (!cache.includes('no-store') || cache.includes('public') ||
      headers['referrer-policy'] !== 'no-referrer' || headers['x-content-type-options'] !== 'nosniff') {
    return 'FAIL cabecalhos';
  }
  if (state === 'closed') {
    return status === 404 && !/text\/html/i.test(headers['content-type'] ?? '') && !/<html\b/i.test(html)
      ? 'PASS resposta-404' : 'FAIL ausencia-nao-comprovada';
  }
  if (status !== 200 || !/^text\/html(?:;|$)/i.test(headers['content-type'] ?? '') ||
      !html.includes('<button type="button" id="claim" disabled>')) return 'FAIL pagina-inesperada';
  // O BFF só emite este sinal ao receber exatamente um ngsw-bypass=true.
  if (bypass !== 'true') return 'FAIL query-nao-confirmada';
  // O navegador normaliza CRLF antes de validar o script. Recusar também CSP ampliada.
  const script = /<script>([\s\S]*?)<\/script>/i.exec(html)?.[1];
  if (!script || html.match(/<script\b/gi)?.length !== 1) return 'FAIL script';
  const hash = createHash('sha256').update(script.replace(/\r\n?/g, '\n')).digest('base64');
  const expected = `default-src 'none'; script-src 'sha256-${hash}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`;
  return headers['content-security-policy'] === expected ? 'PASS pagina-privada' : 'FAIL csp';
}

export async function probe(args, request = get) {
  const [origin, state = 'closed'] = args;
  if (args.length > 2 || !['closed', 'denied', 'landing'].includes(state) ||
      !/^https:\/\/[a-z0-9.-]+\/?$/i.test(origin ?? '')) return 'FAIL argumentos';
  try {
    return inspect(await readPage(origin, request), state);
  } catch {
    // Não ecoar erros, corpo, parâmetros ou cabeçalhos da rede.
    return 'FAIL leitura';
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await probe(process.argv.slice(2));
  console.log(result);
  if (!result.startsWith('PASS ')) process.exitCode = 1;
}
