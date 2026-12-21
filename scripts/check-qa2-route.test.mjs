import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import test from 'node:test';
import { probe } from './check-qa2-route.mjs';

const origin = 'https://web.example.invalid';
const script = 'first();\nsecond();';
const csp = source => `default-src 'none'; script-src 'sha256-${createHash('sha256').update(source).digest('base64')}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`;
const html = `<button type="button" id="claim" disabled>Confirmar</button><script>${script}</script>`;
const privateHeaders = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
};
const headers = {
  ...privateHeaders, 'content-type': 'text/html; charset=utf-8',
  'x-qa-worker-bypass': 'true',
  'content-security-policy': csp(script),
};

function reply(statusCode, headers = {}, body = '') {
  return (_url, _options, receive) => {
    receive(Object.assign(Readable.from([Buffer.from(body)]), { statusCode, headers }));
    return new EventEmitter();
  };
}

test('uma leitura sem sessão, query pública fixa, TLS verificado, fechado por padrão', async () => {
  const calls = [];
  const result = await probe([origin], (url, opts, receive) => {
    calls.push({ url: url.href, opts });
    return reply(404, privateHeaders)(url, opts, receive);
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${origin}/api/v1/auth/qa-access?ngsw-bypass=true`);
  assert.deepEqual(Object.keys(calls[0].opts.headers), ['Accept', 'Cache-Control']);
  assert.equal(calls[0].opts.rejectUnauthorized, true);
  assert.equal(result, 'PASS resposta-404');
  assert.match(await probe([origin], reply(200, headers, html)), /^FAIL/);
});

test('recusa link, fragmento, usuário, protocolo e modo indevidos antes da rede', async () => {
  let calls = 0;
  for (const args of [[`${origin}/path`], [`${origin}#x`], [`${origin}?q=x`],
    ['https://user@example.invalid'], ['http://web.example.invalid'], [origin, 'claim'], [origin, 'closed', 'x']]) {
    assert.equal(await probe(args, () => { calls++; }), 'FAIL argumentos');
  }
  assert.equal(calls, 0);
});

test('401 do BFF demonstra recusa anônima, não prova fechamento', async () => {
  const denied = reply(401, { 'content-type': 'application/problem+json; charset=utf-8' });
  assert.equal(await probe([origin], denied), 'FAIL confirmar-fechamento-no-host');
  assert.equal(await probe([origin, 'denied'], denied), 'PASS acesso-anonimo-negado');
  assert.match(await probe([origin, 'denied'], reply(401, headers, html)), /^FAIL/);
  assert.match(await probe([origin, 'denied'], reply(200, headers, html)), /^FAIL/);
  assert.match(await probe([origin, 'landing'], denied), /^FAIL/);
});

test('não aceita fallback Angular, 404 HTML, redirect ou indisponibilidade como fechamento', async () => {
  for (const response of [reply(200, {}, '<app-root/>'), reply(404, headers, html),
    reply(404, { location: '/' }), reply(302), reply(503)]) {
    assert.match(await probe([origin], response), /^FAIL/);
  }
});

test('landing exige o sinal único do BFF de que a query chegou intacta', async () => {
  for (const value of [undefined, '', 'false', 'true, true', 'true, false']) {
    const response = reply(200, { ...headers, 'x-qa-worker-bypass': value }, html);
    assert.equal(await probe([origin, 'landing'], response), 'FAIL query-nao-confirmada');
  }
  assert.equal(await probe([origin, 'landing'], reply(200, { ...headers, age: '0' }, html)), 'PASS pagina-privada');
});

test('404 genérico ou contraditório não serve como resposta privada do BFF', async () => {
  for (const patch of [{ 'cache-control': undefined }, { 'referrer-policy': '' },
    { 'x-content-type-options': '' }, { 'x-qa-worker-bypass': 'true' }]) {
    assert.match(await probe([origin], reply(404, { ...privateHeaders, ...patch })), /^FAIL/);
  }
  assert.match(await probe([origin], reply(404)), /^FAIL/);
});

test('não aceita uma resposta guardada em cache como prova da janela atual', async () => {
  for (const patch of [{ age: '30' }, { age: '1, 0' }, { 'cache-control': 'public, no-store' }]) {
    assert.match(await probe([origin], reply(404, { ...privateHeaders, ...patch })), /^FAIL/);
    assert.match(await probe([origin, 'landing'], reply(200, { ...headers, ...patch }, html)), /^FAIL/);
  }
});

test('hash do script deve coincidir com o texto que o navegador interpreta', async () => {
  const check = (body, policy) => probe([origin, 'landing'], reply(200, { ...headers, 'content-security-policy': policy }, body));
  assert.equal(await check(html, csp(script)), 'PASS pagina-privada');
  const windows = html.replaceAll('\n', '\r\n');
  assert.equal(await check(windows, csp(script)), 'PASS pagina-privada');
  assert.equal(await check(windows, csp(script.replaceAll('\n', '\r\n'))), 'FAIL csp');
  assert.equal(await check(html, csp(script) + "; script-src 'unsafe-inline'"), 'FAIL csp');
  assert.equal(await check(html + '<script src="/x"></script>', csp(script)), 'FAIL script');
});

test('recusa conteúdo inesperado, sessão antecipada e resposta sem proteção', async () => {
  const check = (patch, body = html) => probe([origin, 'landing'], reply(200, { ...headers, ...patch }, body));
  for (const patch of [{ 'set-cookie': ['sentinela'] }, { 'cache-control': 'public' },
    { 'referrer-policy': '' }, { 'x-content-type-options': '' }, { 'content-type': 'text/plain' }]) {
    assert.match(await check(patch), /^FAIL/);
  }
  assert.equal(await check({}, '<app-root/>'), 'FAIL pagina-inesperada');
});

test('falha sem ecoar erros de rede, corpo ou cabeçalhos', async () => {
  assert.equal(await probe([origin], () => { throw new Error('sentinela'); }), 'FAIL leitura');
  assert.equal(await probe([origin], reply(404, {}, 'x'.repeat(65537))), 'FAIL leitura');
  assert.equal(await probe([origin], reply(404, { 'set-cookie': ['sentinela'] })), 'FAIL efeito-inesperado');
});
